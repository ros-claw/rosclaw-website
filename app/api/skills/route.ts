import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { authenticateApiKey } from "@/lib/api-key"
import { normalizePublicHttpsUrl } from "@/lib/security/public-url"
import { canonicalRegistrySourceUrl } from "@/lib/github/source-url"
import { createPublicRegistryClient, registryErrorKind, withRegistryTimeout } from "@/lib/registry/public-client"
import { SKILL_LIST_COLUMNS } from "@/lib/registry/list-columns"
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

// GET /api/skills - List all approved skills
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const category = searchParams.get("category")
  const search = searchParams.get("search")

  try {
    const supabase = createPublicRegistryClient()

    const data = await withRegistryTimeout(readAllRegistryRows((from, to, signal) => {
      let query = supabase
        .from("skills")
        .select(SKILL_LIST_COLUMNS, { count: "exact" })
        .eq("status", "approved")
        .order("downloads_count", { ascending: false })
        .order("id", { ascending: true })

      if (category && category !== "all") {
        query = query.eq("category", category)
      }

      if (search) {
        query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`)
      }

      return query.range(from, to).abortSignal(signal)
    }))

    const skills = (data || []).map((s) => {
      const rawGithubRepoUrl = normalizePublicHttpsUrl(s.github_repo_url)
      const githubRepoUrl = rawGithubRepoUrl
        ? canonicalRegistrySourceUrl(rawGithubRepoUrl, s.name, "skill")
        : undefined
      return {
        id: s.id,
        name: s.name,
        displayName: s.display_name,
        description: s.description,
        category: s.category,
        version: s.version,
        authorName: s.author_name,
        authorUrl: normalizePublicHttpsUrl(s.author_url),
        githubRepoUrl,
        githubUpdatedAt: s.github_updated_at,
        lastSyncedAt: s.last_synced_at,
        officialPublisher: isOfficial(githubRepoUrl),
        downloadsCount: s.downloads_count,
        viewsCount: s.views_count || 0,
        githubStars: s.github_stars || 0,
        rating: s.rating,
        reviewCount: s.review_count,
        status: s.status,
        robotTypes: s.robot_types || [],
        tags: s.tags || [],
        dependencies: s.dependencies || [],
        iconUrl: s.icon_url,
      }
    })

    return NextResponse.json(skills)
  } catch (err: any) {
    const kind = registryErrorKind(err)
    console.error("Skills API error:", kind, err)
    if (acceptsRegistrySnapshot(req.headers)) {
      return NextResponse.json(listRegistrySnapshot("skills", category, search), { headers: registrySnapshotHeaders })
    }
    return NextResponse.json({ error: "Registry temporarily unavailable", reason: kind }, { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } })
  }
}

// POST /api/skills - Create a new skill
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(req)
    const body = await req.json()

    // Validate required fields
    const required = ["name", "display_name", "description", "author_name"]
    for (const field of required) {
      if (!body[field]) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        )
      }
    }

    const rawGithubRepoUrl = body.github_repo_url
      ? normalizePublicHttpsUrl(body.github_repo_url)
      : undefined
    if (body.github_repo_url && !rawGithubRepoUrl) {
      return NextResponse.json(
        { error: "github_repo_url must be a public HTTPS URL" },
        { status: 400 }
      )
    }
    const githubRepoUrl = rawGithubRepoUrl
      ? canonicalRegistrySourceUrl(rawGithubRepoUrl, body.name, "skill")
      : undefined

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
      // Session authentication
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 })
      }
      userId = user.id
      status = "pending"
    }

    // Check if skill name already exists
    const { data: existing } = await client
      .from("skills")
      .select("name")
      .eq("name", body.name)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: "Skill with this name already exists" },
        { status: 409 }
      )
    }

    // Insert new skill
    const { data, error } = await client
      .from("skills")
      .insert({
        name: body.name,
        display_name: body.display_name,
        description: body.description,
        long_description: body.long_description,
        readme_content: body.readme_content,
        category: body.category,
        version: body.version || "1.0.0",
        author_user_id: userId,
        author_name: body.author_name,
        author_url: body.author_url,
        github_repo_url: githubRepoUrl,
        robot_types: body.robot_types || [],
        tags: body.tags || [],
        compatible_robots: body.compatible_robots || [],
        dependencies: body.dependencies || [],
        status,
        icon_url: body.icon_url,
      })
      .select()
      .single()

    if (error) {
      console.error("Supabase insert error:", error)
      return NextResponse.json(
        { error: "Failed to create skill" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      id: data.id,
      name: data.name,
      display_name: data.display_name,
      status: data.status,
      message: "Skill created successfully",
    }, { status: 201 })

  } catch (err: any) {
    console.error("Skills POST error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE /api/skills?id=xxx - Delete a skill
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json(
        { error: "Skill ID required" },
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
        const { data: skill } = await adminClient
          .from("skills")
          .select("author_user_id")
          .eq("id", id)
          .single()

        if (!skill || skill.author_user_id !== identity.userId) {
          return NextResponse.json(
            { error: "You can only delete your own skills" },
            { status: 403 }
          )
        }
      }
    } else {
      // Session authentication - can only delete own skills
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 })
      }

      const { data: skill } = await supabase
        .from("skills")
        .select("author_user_id")
        .eq("id", id)
        .single()

      if (!skill || skill.author_user_id !== user.id) {
        return NextResponse.json(
          { error: "You can only delete your own skills" },
          { status: 403 }
        )
      }
    }

    const { error } = await adminClient
      .from("skills")
      .delete()
      .eq("id", id)

    if (error) {
      console.error("Delete error:", error)
      return NextResponse.json(
        { error: "Failed to delete skill" },
        { status: 500 }
      )
    }

    return NextResponse.json({ message: "Skill deleted successfully" })

  } catch (err: any) {
    console.error("Skills DELETE error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
