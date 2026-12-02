import { NextRequest, NextResponse } from "next/server"
import { loadMcpSnapshot } from "@/lib/registry/server"
import { acceptsRegistrySnapshot, registrySnapshotHeaders } from "@/lib/registry/snapshot"
import { createServerClient } from "@supabase/ssr"
import { isDeepStrictEqual } from "node:util"
import { authenticateApiKey } from "@/lib/api-key"
import {
  getManifestValidationMetadata,
} from "@/lib/registry/verification"
import { normalizePublicHttpsUrl } from "@/lib/security/public-url"
import { canonicalRegistrySourceUrl } from "@/lib/github/source-url"
import { registryErrorKind, withRegistryTimeout } from "@/lib/registry/public-client"

function isOfficial(repoUrl: string | undefined) {
  if (!repoUrl) return false
  try { return ["ros-claw", "rosclaw"].includes(new URL(repoUrl).pathname.split("/").filter(Boolean)[0]?.toLowerCase()) } catch { return false }
}

function createClient(req: NextRequest) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return req.cookies.get(name)?.value
        },
        set(name, value, options) {},
        remove(name, options) {},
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

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string[] }> }
) {
  const { id } = await params
  const fullPath = id.join("/")
  try {
    const supabase = createClient(req)

    // Name is the canonical public path. Only UUID paths need an ID fallback.
    let { data, error } = await withRegistryTimeout(supabase
        .from("mcp_packages")
        .select("*")
        .eq("name", fullPath)
        .maybeSingle())
    if (error) throw error
    if (!data && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(fullPath)) {
      const result = await withRegistryTimeout(supabase
        .from("mcp_packages")
        .select("*")
        .eq("id", fullPath)
        .maybeSingle())
      data = result.data
      error = result.error
      if (error) throw error
    }

    if (error || !data) {
      return NextResponse.json(
        { error: "Package not found" },
        { status: 404 }
      )
    }

    // Only return approved packages (unless admin or owner)
    if (data.status !== "approved") {
      const { data: { user } } = await supabase.auth.getUser()
      const apiKey = req.headers.get("x-api-key")
      const identity = apiKey ? await authenticateApiKey(apiKey) : null

      const isAdmin = identity?.kind === "admin"
      const isOwner =
        user?.id === data.author_user_id ||
        (identity?.kind === "user" && identity.userId === data.author_user_id)

      if (!isAdmin && !isOwner) {
        return NextResponse.json(
          { error: "Package not found" },
          { status: 404 }
        )
      }
    }

    const validation = getManifestValidationMetadata(data)
    const manifestValidated = validation !== null
    const rawGithubRepoUrl = normalizePublicHttpsUrl(data.github_repo_url)
    const githubRepoUrl = rawGithubRepoUrl
      ? canonicalRegistrySourceUrl(rawGithubRepoUrl, data.name, "mcp")
      : undefined
    const pkg = {
      id: data.id,
      name: data.name,
      description: data.description,
      longDescription: data.long_description,
      readmeContent: data.readme_content,
      authorName: data.author_name,
      author_user_id: data.author_user_id,
      githubRepoUrl,
      githubUpdatedAt: data.github_updated_at,
      lastSyncedAt: data.last_synced_at,
      officialPublisher: isOfficial(githubRepoUrl),
      manifestValidated,
      verified: manifestValidated,
      manifestValidatedAt: validation?.validatedAt,
      manifestValidationEvidence: validation?.evidence,
      manifestValidationEvidenceUrl: validation?.evidenceUrl,
      category: data.category,
      robotType: data.robot_type,
      version: data.version,
      entryPoint: data.entry_point || "server.py",
      downloadsCount: data.downloads_count,
      viewsCount: data.views_count || 0,
      githubStars: data.github_stars || 0,
      rating: data.rating,
      tags: data.tags || [],
      tools: data.tools || [],
      status: data.status,
    }

    return NextResponse.json(pkg)
  } catch (err: any) {
    const kind = registryErrorKind(err)
    console.error("MCP Package API error:", kind, err)
    if (acceptsRegistrySnapshot(req.headers)) {
      const pkg = loadMcpSnapshot(fullPath)
      if (pkg) return NextResponse.json({ ...pkg, verified: false }, { headers: registrySnapshotHeaders })
    }
    return NextResponse.json(
      { error: "Registry temporarily unavailable", reason: kind },
      { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    )
  }
}

// POST /api/mcp-packages/[...id]/view - Increment view count
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string[] }> }
) {
  try {
    const { id } = await params
    const fullPath = id.join("/")
    const { searchParams } = new URL(req.url)
    const action = searchParams.get("action")

    if (action !== "view") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    // Use admin client to bypass RLS for incrementing views
    const adminClient = createAdminClient()

    // Try to find by ID first, then by name
    let result = await adminClient
      .from("mcp_packages")
      .select("id")
      .eq("id", fullPath)
      .single()

    if (!result.data) {
      result = await adminClient
        .from("mcp_packages")
        .select("id")
        .eq("name", fullPath)
        .single()
    }

    if (!result.data) {
      return NextResponse.json({ error: "Package not found" }, { status: 404 })
    }

    // Increment views_count
    const { data: current } = await adminClient
      .from("mcp_packages")
      .select("views_count")
      .eq("id", result.data.id)
      .single()

    const { error } = await adminClient
      .from("mcp_packages")
      .update({ views_count: (current?.views_count || 0) + 1 })
      .eq("id", result.data.id)

    if (error) {
      console.error("Failed to increment views:", error)
      return NextResponse.json({ error: "Failed to increment views" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error("MCP Package POST error:", err.message)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT /api/mcp-packages/[...id] - Update package (for sync)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string[] }> }
) {
  try {
    const { id } = await params
    const fullPath = id.join("/")
    const body = await req.json()

    const apiKey = req.headers.get("x-api-key")
    const identity = await authenticateApiKey(apiKey)
    if (!identity) {
      return NextResponse.json(
        { error: "Invalid or missing API key" },
        { status: 401 }
      )
    }

    const adminClient = createAdminClient()

    // Find package by ID or name
    let { data: existing } = await adminClient
      .from("mcp_packages")
      .select("id,author_user_id,description,long_description,readme_content,category,robot_type,tags,tools,version,entry_point,status")
      .eq("id", fullPath)
      .single()

    if (!existing) {
      const result = await adminClient
        .from("mcp_packages")
        .select("id,author_user_id,description,long_description,readme_content,category,robot_type,tags,tools,version,entry_point,status")
        .eq("name", fullPath)
        .single()
      existing = result.data
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Package not found" },
        { status: 404 }
      )
    }

    if (identity.kind === "user" && existing.author_user_id !== identity.userId) {
      return NextResponse.json(
        { error: "You can only update your own packages" },
        { status: 403 }
      )
    }

    // Build update data
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    // Only update provided fields
    if (body.description !== undefined) updateData.description = body.description
    if (body.long_description !== undefined) updateData.long_description = body.long_description
    if (body.readme_content !== undefined) updateData.readme_content = body.readme_content
    if (body.github_stars !== undefined && identity.kind === "admin") {
      updateData.github_stars = body.github_stars
    }
    if (body.github_forks !== undefined && identity.kind === "admin") {
      updateData.github_forks = body.github_forks
    }
    if (body.category !== undefined) updateData.category = body.category
    if (body.robot_type !== undefined) updateData.robot_type = body.robot_type
    if (body.tags !== undefined) updateData.tags = body.tags
    if (body.tools !== undefined) updateData.tools = body.tools
    if (body.version !== undefined) updateData.version = body.version
    if (body.entry_point !== undefined) updateData.entry_point = body.entry_point
    if (body.last_synced_at !== undefined && identity.kind === "admin") {
      updateData.last_synced_at = body.last_synced_at
    }

    const invalidatesManifestAttestation = [
      "description",
      "long_description",
      "readme_content",
      "category",
      "robot_type",
      "tags",
      "tools",
      "version",
      "entry_point",
    ].some(
      (field) =>
        body[field] !== undefined &&
        !isDeepStrictEqual(body[field], existing[field as keyof typeof existing]),
    )

    if (invalidatesManifestAttestation) {
      updateData.is_verified = false
      updateData.manifest_validated_at = null
      updateData.manifest_validation_evidence = null
      if (identity.kind === "user") {
        updateData.status = "pending"
      }
    }

    // Only admins can change approval status
    if (body.status !== undefined && identity.kind === "admin") {
      updateData.status = body.status
      if (body.status !== "approved") {
        updateData.is_verified = false
        updateData.manifest_validated_at = null
        updateData.manifest_validation_evidence = null
      }
    }

    const { data, error } = await adminClient
      .from("mcp_packages")
      .update(updateData)
      .eq("id", existing.id)
      .select()
      .single()

    if (error) {
      console.error("Update error:", error)
      return NextResponse.json(
        { error: "Failed to update package" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      id: data.id,
      name: data.name,
      message: "Package updated successfully",
      updated_fields: Object.keys(updateData),
    })

  } catch (err: any) {
    console.error("MCP Package PUT error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE /api/mcp-packages/[...id] - Delete package
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string[] }> }
) {
  try {
    const { id } = await params
    const fullPath = id.join("/")

    const apiKey = req.headers.get("x-api-key")
    const identity = await authenticateApiKey(apiKey)
    if (!identity) {
      return NextResponse.json(
        { error: "Invalid or missing API key" },
        { status: 401 }
      )
    }

    const adminClient = createAdminClient()

    // Find package by ID or name
    let { data: existing } = await adminClient
      .from("mcp_packages")
      .select("id, author_user_id")
      .eq("id", fullPath)
      .single()

    if (!existing) {
      const result = await adminClient
        .from("mcp_packages")
        .select("id, author_user_id")
        .eq("name", fullPath)
        .single()
      existing = result.data
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Package not found" },
        { status: 404 }
      )
    }

    if (identity.kind === "user" && existing.author_user_id !== identity.userId) {
      return NextResponse.json(
        { error: "You can only delete your own packages" },
        { status: 403 }
      )
    }

    const { error } = await adminClient
      .from("mcp_packages")
      .delete()
      .eq("id", existing.id)

    if (error) {
      console.error("Delete error:", error)
      return NextResponse.json(
        { error: "Failed to delete package" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: "Package deleted successfully",
      id: existing.id,
    })
  } catch (err: any) {
    console.error("MCP Package DELETE error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
