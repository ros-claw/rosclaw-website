import { NextRequest, NextResponse } from "next/server"
import { loadSkillSnapshot } from "@/lib/registry/server"
import { acceptsRegistrySnapshot, registrySnapshotHeaders } from "@/lib/registry/snapshot"
import { createServerClient } from "@supabase/ssr"
import { isDeepStrictEqual } from "node:util"
import { authenticateApiKey } from "@/lib/api-key"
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

    // Convert dash format to slash format (e.g., "owner-repo" -> "owner/repo")
    const slashPath = fullPath.replace(/^([^-]+)-(.+)$/, "$1/$2")

    const candidates: { field: "name" | "id"; value: string }[] = [
      { field: "name", value: fullPath },
    ]
    if (slashPath !== fullPath) candidates.push({ field: "name", value: slashPath })
    if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(fullPath)) candidates.push({ field: "id", value: fullPath })
    let data = null
    for (const candidate of candidates) {
      const result = await withRegistryTimeout(supabase
        .from("skills")
        .select("*")
        .eq(candidate.field, candidate.value)
        .maybeSingle())
      if (result.error) throw result.error
      if (result.data) { data = result.data; break }
    }

    if (!data) {
      return NextResponse.json(
        { error: "Skill not found" },
        { status: 404 }
      )
    }

    // Only return approved skills (unless admin or owner)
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
          { error: "Skill not found" },
          { status: 404 }
        )
      }
    }

    const rawGithubRepoUrl = normalizePublicHttpsUrl(data.github_repo_url)
    const githubRepoUrl = rawGithubRepoUrl
      ? canonicalRegistrySourceUrl(rawGithubRepoUrl, data.name, "skill")
      : undefined
    const skill = {
      id: data.id,
      name: data.name,
      displayName: data.display_name,
      description: data.description,
      longDescription: data.long_description,
      readmeContent: data.readme_content,
      category: data.category,
      version: data.version,
      authorName: data.author_name,
      authorUrl: normalizePublicHttpsUrl(data.author_url),
      githubRepoUrl,
      githubUpdatedAt: data.github_updated_at,
      lastSyncedAt: data.last_synced_at,
      officialPublisher: isOfficial(githubRepoUrl),
      viewsCount: data.views_count || 0,
      githubStars: data.github_stars || 0,
      rating: data.rating,
      reviewCount: data.review_count,
      status: data.status,
      robotTypes: data.robot_types || [],
      tags: data.tags || [],
      compatibleRobots: data.compatible_robots || [],
      dependencies: data.dependencies || [],
      iconUrl: data.icon_url,
    }

    return NextResponse.json(skill)
  } catch (err: any) {
    const kind = registryErrorKind(err)
    console.error("Skill API error:", kind, err)
    if (acceptsRegistrySnapshot(req.headers)) {
      const skill = loadSkillSnapshot(fullPath)
      if (skill) return NextResponse.json(skill, { headers: registrySnapshotHeaders })
    }
    return NextResponse.json(
      { error: "Registry temporarily unavailable", reason: kind },
      { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    )
  }
}

// POST /api/skills/[...id]?action=view - Increment view count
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

    // Convert dash format to slash format
    const slashPath = fullPath.replace(/^([^-]+)-(.+)$/, "$1/$2")

    // Use admin client to bypass RLS
    const adminClient = createAdminClient()

    // Try to find skill by name (both formats)
    let result = await adminClient
      .from("skills")
      .select("id, views_count")
      .eq("name", fullPath)
      .single()

    if (!result.data && slashPath !== fullPath) {
      result = await adminClient
        .from("skills")
        .select("id, views_count")
        .eq("name", slashPath)
        .single()
    }

    if (!result.data) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 })
    }

    // Increment views_count
    const { error } = await adminClient
      .from("skills")
      .update({ views_count: (result.data.views_count || 0) + 1 })
      .eq("id", result.data.id)

    if (error) {
      console.error("Failed to increment views:", error)
      return NextResponse.json({ error: "Failed to increment views" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error("Skill POST error:", err.message)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT /api/skills/[...id] - Update skill (for sync)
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

    // Find skill by ID or name
    let { data: existing } = await adminClient
      .from("skills")
      .select("id,author_user_id,description,long_description,readme_content,display_name,category,robot_types,tags,version,status")
      .eq("id", fullPath)
      .single()

    if (!existing) {
      const result = await adminClient
        .from("skills")
        .select("id,author_user_id,description,long_description,readme_content,display_name,category,robot_types,tags,version,status")
        .eq("name", fullPath)
        .single()
      existing = result.data
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Skill not found" },
        { status: 404 }
      )
    }

    if (identity.kind === "user" && existing.author_user_id !== identity.userId) {
      return NextResponse.json(
        { error: "You can only update your own skills" },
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
    if (body.display_name !== undefined) updateData.display_name = body.display_name
    if (body.github_stars !== undefined && identity.kind === "admin") {
      updateData.github_stars = body.github_stars
    }
    if (body.category !== undefined) updateData.category = body.category
    if (body.robot_types !== undefined) updateData.robot_types = body.robot_types
    if (body.tags !== undefined) updateData.tags = body.tags
    if (body.version !== undefined) updateData.version = body.version

    const requiresModeration = [
      "description",
      "long_description",
      "readme_content",
      "display_name",
      "category",
      "robot_types",
      "tags",
      "version",
    ].some(
      (field) =>
        body[field] !== undefined &&
        !isDeepStrictEqual(body[field], existing[field as keyof typeof existing]),
    )

    if (requiresModeration && identity.kind === "user") {
      updateData.status = "pending"
    }

    // Only admins can change approval status
    if (body.status !== undefined && identity.kind === "admin") {
      updateData.status = body.status
    }

    const { data, error } = await adminClient
      .from("skills")
      .update(updateData)
      .eq("id", existing.id)
      .select()
      .single()

    if (error) {
      console.error("Update error:", error)
      return NextResponse.json(
        { error: "Failed to update skill" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      id: data.id,
      name: data.name,
      message: "Skill updated successfully",
      updated_fields: Object.keys(updateData),
    })

  } catch (err: any) {
    console.error("Skill PUT error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE /api/skills/[...id] - Delete skill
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

    // Find skill by ID or name
    let { data: existing } = await adminClient
      .from("skills")
      .select("id, author_user_id")
      .eq("id", fullPath)
      .single()

    if (!existing) {
      const result = await adminClient
        .from("skills")
        .select("id, author_user_id")
        .eq("name", fullPath)
        .single()
      existing = result.data
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Skill not found" },
        { status: 404 }
      )
    }

    if (identity.kind === "user" && existing.author_user_id !== identity.userId) {
      return NextResponse.json(
        { error: "You can only delete your own skills" },
        { status: 403 }
      )
    }

    const { error } = await adminClient
      .from("skills")
      .delete()
      .eq("id", existing.id)

    if (error) {
      console.error("Delete error:", error)
      return NextResponse.json(
        { error: "Failed to delete skill" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: "Skill deleted successfully",
      id: existing.id,
    })
  } catch (err: any) {
    console.error("Skill DELETE error:", err.message)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
