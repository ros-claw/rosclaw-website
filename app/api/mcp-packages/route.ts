import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { authenticateApiKey } from "@/lib/api-key"
import {
  getManifestValidationMetadata,
} from "@/lib/registry/verification"
import { normalizePublicHttpsUrl } from "@/lib/security/public-url"
import { canonicalRegistrySourceUrl } from "@/lib/github/source-url"
import { createPublicRegistryClient, registryErrorKind, withRegistryTimeout } from "@/lib/registry/public-client"
import { MCP_LIST_COLUMNS } from "@/lib/registry/list-columns"
import { readAllRegistryRows } from "@/lib/registry/pagination"
import { listRegistrySnapshot } from "@/lib/registry/server"
import { acceptsRegistrySnapshot, registrySnapshotHeaders } from "@/lib/registry/snapshot"

function isOfficial(repoUrl: string | undefined) {
  if (!repoUrl) return false
  try { return ["ros-claw", "rosclaw"].includes(new URL(repoUrl).pathname.split("/").filter(Boolean)[0]?.toLowerCase()) } catch { return false }
}

// Helper to create Supabase client from request cookies
function createClient(req: NextRequest) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return req.cookies.get(name)?.value
        },
        set(name, value, options) {
          // Not setting cookies in API route
        },
        remove(name, options) {
          // Not removing cookies in API route
        },
      },
    }
  )
}

// Helper to create Supabase admin client (service role - bypasses RLS)
function createAdminClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        get() { return undefined },
        set() {},
        remove() {},
      },
    }
  )
}

// GET /api/mcp-packages - List all approved packages
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const category = searchParams.get("category")
  const search = searchParams.get("search")

  try {
    const supabase = createPublicRegistryClient()

    const data = await withRegistryTimeout(readAllRegistryRows((from, to, signal) => {
      let query = supabase
        .from("mcp_packages")
        .select(MCP_LIST_COLUMNS, { count: "exact" })
        .eq("status", "approved")
        .order("downloads_count", { ascending: false })
        .order("id", { ascending: true })

      if (category && category !== "all") {
        query = query.eq("robot_type", category)
      }

      if (search) {
        query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`)
      }

      return query.range(from, to).abortSignal(signal)
    }))

    const packages = (data || []).map((p) => {
      const validation = getManifestValidationMetadata(p)
      const manifestValidated = validation !== null
      const rawGithubRepoUrl = normalizePublicHttpsUrl(p.github_repo_url)
      const githubRepoUrl = rawGithubRepoUrl
        ? canonicalRegistrySourceUrl(rawGithubRepoUrl, p.name, "mcp")
        : undefined
      return {
      id: p.id,
      name: p.name,
      description: p.description,
      authorName: p.author_name,
      githubRepoUrl,
      githubUpdatedAt: p.github_updated_at,
      lastSyncedAt: p.last_synced_at,
      officialPublisher: isOfficial(githubRepoUrl),
      manifestValidated,
      verified: manifestValidated,
      manifestValidatedAt: validation?.validatedAt,
      manifestValidationEvidence: validation?.evidence,
      manifestValidationEvidenceUrl: validation?.evidenceUrl,
      category: p.category,
      robotType: p.robot_type,
      version: p.version,
      downloadsCount: p.downloads_count,
      viewsCount: p.views_count || 0,
      githubStars: p.github_stars || 0,
      rating: p.rating,
      tags: p.tags || [],
      tools: p.tools || [],
      }
    })

    return NextResponse.json(packages)
  } catch (err: any) {
    const kind = registryErrorKind(err)
    console.error("MCP Packages API error:", kind, err)
    if (acceptsRegistrySnapshot(req.headers)) {
      return NextResponse.json(listRegistrySnapshot("mcps", category, search), { headers: registrySnapshotHeaders })
    }
    return NextResponse.json({ error: "Registry temporarily unavailable", reason: kind }, { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } })
  }
}

// POST /api/mcp-packages - Create a new MCP package
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(req)
    const body = await req.json()

    // Validate required fields
    const required = ["name", "description", "github_repo_url", "author_name"]
    for (const field of required) {
      if (!body[field]) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        )
      }
    }

    const rawGithubRepoUrl = normalizePublicHttpsUrl(body.github_repo_url)
    if (!rawGithubRepoUrl) {
      return NextResponse.json(
        { error: "github_repo_url must be a public HTTPS URL" },
        { status: 400 }
      )
    }
    const githubRepoUrl = canonicalRegistrySourceUrl(rawGithubRepoUrl, body.name, "mcp")

    // Check for API key or session authentication
    const apiKey = req.headers.get("x-api-key")
    let userId: string | null = null
    let status: string
    let client = supabase

    if (apiKey) {
      const identity = await authenticateApiKey(apiKey)
      if (!identity) {
        return NextResponse.json({ error: "Invalid API key" }, { status: 401 })
      }
      if (identity.kind === "user") {
        userId = identity.userId
      }
      status = identity.kind === "admin" ? "approved" : "pending"
      // Use admin client to bypass RLS for API key auth
      client = createAdminClient()
    } else {
      // Session authentication (for web users)
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError) {
        console.error("Session error:", userError)
      }
      if (!user) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 })
      }
      userId = user.id
      status = "pending"
    }

    // Check if package name already exists
    const { data: existing } = await client
      .from("mcp_packages")
      .select("name")
      .eq("name", body.name)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: "Package with this name already exists" },
        { status: 409 }
      )
    }

    // Insert new package
    const { data, error } = await client
      .from("mcp_packages")
      .insert({
        name: body.name,
        description: body.description,
        long_description: body.long_description,
        readme_content: body.readme_content,
        category: body.category,
        version: body.version || "1.0.0",
        author_user_id: userId,
        author_name: body.author_name,
        github_repo_url: githubRepoUrl,
        robot_type: body.robot_type,
        tags: body.tags || [],
        tools: body.tools || [],
        status,
        is_verified: false,  // Publication approval never creates a verification attestation.
      })
      .select()
      .single()

    if (error) {
      console.error("Supabase insert error:", error)
      return NextResponse.json(
        { error: "Failed to create package" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      id: data.id,
      name: data.name,
      description: data.description,
      status: data.status,
      message: "Package created successfully",
    }, { status: 201 })

  } catch (err: any) {
    console.error("MCP Packages POST error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE /api/mcp-packages?id=xxx - Delete a package
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json(
        { error: "Package ID required" },
        { status: 400 }
      )
    }

    const supabase = createClient(req)
    const adminClient = createAdminClient()

    const apiKey = req.headers.get("x-api-key")

    if (apiKey) {
      const identity = await authenticateApiKey(apiKey)
      if (!identity) {
        return NextResponse.json({ error: "Invalid API key" }, { status: 401 })
      }

      if (identity.kind === "user") {
        const { data: pkg } = await adminClient
          .from("mcp_packages")
          .select("author_user_id")
          .eq("id", id)
          .single()

        if (!pkg || pkg.author_user_id !== identity.userId) {
          return NextResponse.json(
            { error: "You can only delete your own packages" },
            { status: 403 }
          )
        }
      }
    } else {
      // Session authentication - can only delete own packages
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 })
      }

      const { data: pkg } = await supabase
        .from("mcp_packages")
        .select("author_user_id")
        .eq("id", id)
        .single()

      if (!pkg || pkg.author_user_id !== user.id) {
        return NextResponse.json(
          { error: "You can only delete your own packages" },
          { status: 403 }
        )
      }
    }

    const { error } = await adminClient
      .from("mcp_packages")
      .delete()
      .eq("id", id)

    if (error) {
      console.error("Delete error:", error)
      return NextResponse.json(
        { error: "Failed to delete package" },
        { status: 500 }
      )
    }

    return NextResponse.json({ message: "Package deleted successfully" })

  } catch (err: any) {
    console.error("MCP Packages DELETE error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
