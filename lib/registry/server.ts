import "server-only";

import { cache } from "react";
import { createPublicRegistryClient, withRegistryTimeout } from "@/lib/registry/public-client";
import { MCP_LIST_COLUMNS, SKILL_LIST_COLUMNS } from "@/lib/registry/list-columns";
import type {
  McpPackageDetail,
  McpPackageSummary,
  RegistryLoad,
  SkillDetail,
  SkillSummary,
} from "@/lib/registry/types";
import { getManifestValidationMetadata } from "@/lib/registry/verification";
import { normalizePublicHttpsUrl } from "@/lib/security/public-url";
import { canonicalRegistrySourceUrl } from "@/lib/github/source-url";
import { readAllRegistryRows } from "@/lib/registry/pagination";
import { itemCategories, matchesRegistryCategory, type RegistryKind, type RegistrySummary } from "@/lib/registry/discovery";
import { findRegistrySnapshotRow, registrySnapshotDate, registrySnapshotRows } from "@/lib/registry/snapshot";

type RegistryRow = Record<string, unknown>;

function client() {
  try { return createPublicRegistryClient(); }
  catch { console.error("Registry configuration is missing"); return null; }
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function toolList(value: unknown): { name: string; description: string }[] {
  return Array.isArray(value)
    ? value
        .filter((tool): tool is RegistryRow => typeof tool === "object" && tool !== null)
        .map((tool) => ({
          name: String(tool.name ?? ""),
          description: String(tool.description ?? ""),
        }))
    : [];
}

function isOfficialPublisher(repoUrl: string | undefined, authorName: string) {
  if (authorName.toLowerCase() === "ros-claw" || authorName.toLowerCase() === "rosclaw") return true;
  if (!repoUrl) return false;
  try {
    const owner = new URL(repoUrl).pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    return owner === "ros-claw" || owner === "rosclaw";
  } catch {
    return false;
  }
}

function mcpSummary(row: RegistryRow): McpPackageSummary {
  const validation = getManifestValidationMetadata(row);
  const rawGithubRepoUrl = normalizePublicHttpsUrl(row.github_repo_url);
  const name = String(row.name ?? "");
  const githubRepoUrl = rawGithubRepoUrl
    ? canonicalRegistrySourceUrl(rawGithubRepoUrl, name, "mcp")
    : undefined;
  const authorName = String(row.author_name ?? "");
  return {
    id: String(row.id ?? row.name ?? ""),
    name,
    description: String(row.description ?? ""),
    authorName,
    githubRepoUrl,
    githubUpdatedAt: optionalString(row.github_updated_at),
    lastSyncedAt: optionalString(row.last_synced_at),
    officialPublisher: isOfficialPublisher(githubRepoUrl, authorName),
    manifestValidated: validation !== null,
    manifestValidatedAt: validation?.validatedAt,
    manifestValidationEvidence: validation?.evidence,
    manifestValidationEvidenceUrl: validation?.evidenceUrl,
    category: optionalString(row.category),
    robotType: optionalString(row.robot_type),
    version: optionalString(row.version),
    githubStars: numberValue(row.github_stars),
    viewsCount: numberValue(row.views_count),
    tags: stringList(row.tags),
    tools: toolList(row.tools),
  };
}

function skillSummary(row: RegistryRow): SkillSummary {
  const rawGithubRepoUrl = normalizePublicHttpsUrl(row.github_repo_url);
  const name = String(row.name ?? "");
  const githubRepoUrl = rawGithubRepoUrl
    ? canonicalRegistrySourceUrl(rawGithubRepoUrl, name, "skill")
    : undefined;
  const authorName = String(row.author_name ?? "");
  return {
    id: String(row.id ?? row.name ?? ""),
    name,
    displayName: optionalString(row.display_name),
    description: String(row.description ?? ""),
    authorName,
    githubRepoUrl,
    githubUpdatedAt: optionalString(row.github_updated_at),
    lastSyncedAt: optionalString(row.last_synced_at),
    officialPublisher: isOfficialPublisher(githubRepoUrl, authorName),
    category: optionalString(row.category),
    version: optionalString(row.version),
    githubStars: numberValue(row.github_stars),
    viewsCount: numberValue(row.views_count),
    rating: numberValue(row.rating),
    robotTypes: stringList(row.robot_types),
    tags: stringList(row.tags),
    dependencies: stringList(row.dependencies),
  };
}

function snapshotList<T>(kind: RegistryKind, summarize: (row: RegistryRow) => T): RegistryLoad<T> {
  return {
    items: registrySnapshotRows(kind).map((row) => summarize({ ...row })),
    available: true,
    snapshotDate: registrySnapshotDate,
  };
}

export function listRegistrySnapshot(kind: RegistryKind, category: string | null, search: string | null) {
  const query = search?.toLowerCase();
  const rows = registrySnapshotRows(kind).filter((row) => {
    if (category && category !== "all" && (kind === "mcps" || row.category !== category)) return false;
    return !query || row.name.toLowerCase().includes(query) || row.description.toLowerCase().includes(query);
  });
  return kind === "skills"
    ? rows.map((row) => ({ ...skillSummary({ ...row }), status: row.status, snapshotDate: registrySnapshotDate }))
    : rows.map((row) => ({ ...mcpSummary({ ...row }), status: row.status, verified: false, snapshotDate: registrySnapshotDate }));
}

export const loadMcpPackages = cache(async (): Promise<RegistryLoad<McpPackageSummary>> => {
  const supabase = client();
  if (!supabase) return snapshotList("mcps", mcpSummary);
  const { data, error } = await withRegistryTimeout(readAllRegistryRows<RegistryRow>((from, to, signal) => supabase
    .from("mcp_packages")
    .select(MCP_LIST_COLUMNS, { count: "exact" })
    .eq("status", "approved")
    .order("downloads_count", { ascending: false })
    .order("id", { ascending: true }).range(from, to).abortSignal(signal)))
    .then((data) => ({ data, error: null })).catch((error) => ({ data: null, error }));
  if (error) {
    console.error("MCP registry SSR load failed:", error.message);
    return snapshotList("mcps", mcpSummary);
  }
  const items = ((data ?? []) as RegistryRow[]).map(mcpSummary);
  return { items, available: true };
});

export const loadSkills = cache(async (): Promise<RegistryLoad<SkillSummary>> => {
  const supabase = client();
  if (!supabase) return snapshotList("skills", skillSummary);
  const { data, error } = await withRegistryTimeout(readAllRegistryRows<RegistryRow>((from, to, signal) => supabase
    .from("skills")
    .select(SKILL_LIST_COLUMNS, { count: "exact" })
    .eq("status", "approved")
    .order("downloads_count", { ascending: false })
    .order("id", { ascending: true }).range(from, to).abortSignal(signal)))
    .then((data) => ({ data, error: null })).catch((error) => ({ data: null, error }));
  if (error) {
    console.error("Skill registry SSR load failed:", error.message);
    return snapshotList("skills", skillSummary);
  }
  const items = ((data ?? []) as RegistryRow[]).map(skillSummary);
  return { items, available: true };
});

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loadRelatedRegistryItems(item: RegistrySummary & { snapshotDate?: string }, kind: RegistryKind) {
  const supabase = item.snapshotDate ? null : client();
  const categories = itemCategories(item).filter((category) => category.slug !== "other");
  if (!categories.length) return [];
  const load = async (candidateKind: RegistryKind) => {
    const summarize = candidateKind === "skills" ? skillSummary : mcpSummary;
    const related = (candidates: RegistrySummary[]) => candidates
      .filter((candidate) => candidate.name !== item.name && categories.some((category) => matchesRegistryCategory(candidate, category.slug)))
      .slice(0, 3).map((candidate) => ({ kind: candidateKind, item: candidate }));
    if (!supabase) {
      return related(snapshotList<RegistrySummary>(candidateKind, summarize).items
        .sort((a, b) => (b.githubStars || 0) - (a.githubStars || 0)));
    }
    const table = candidateKind === "skills" ? "skills" : "mcp_packages";
    let query = supabase.from(table).select((candidateKind === "skills" ? SKILL_LIST_COLUMNS : MCP_LIST_COLUMNS) as string)
      .eq("status", "approved").order("github_stars", { ascending: false }).order("id", { ascending: true }).limit(80);
    if (candidateKind === kind && item.category) query = query.eq("category", item.category);
    const { data, error } = await withRegistryTimeout(query).catch(() => ({ data: null, error: true }));
    if (error) return [];
    return related(((data || []) as unknown as RegistryRow[]).map(summarize));
  };
  return (await Promise.all([load(kind), load(kind === "skills" ? "mcps" : "skills")])).flat();
}

export function loadMcpSnapshot(identifier: string): McpPackageDetail | undefined {
  const row = findRegistrySnapshotRow("mcps", [identifier]);
  if (row) return { ...mcpSummary({ ...row }), status: row.status, snapshotDate: registrySnapshotDate };
}

export function loadSkillSnapshot(identifier: string): SkillDetail | undefined {
  const names = [identifier, identifier.replace(/^([^-]+)-(.+)$/, "$1/$2")];
  const row = findRegistrySnapshotRow("skills", names);
  if (row) return { ...skillSummary({ ...row }), status: row.status, snapshotDate: registrySnapshotDate };
}

export const loadMcpPackage = cache(
  async (identifier: string): Promise<McpPackageDetail | null | undefined> => {
    const supabase = client();
    if (!supabase) return loadMcpSnapshot(identifier);
    let result = await withRegistryTimeout(supabase
      .from("mcp_packages")
      .select("*")
      .eq("status", "approved")
      .eq("name", identifier)
      .maybeSingle()).catch((error) => ({ data: null, error }));
    if (!result.data && UUID_PATTERN.test(identifier)) {
      result = await withRegistryTimeout(supabase
        .from("mcp_packages")
        .select("*")
        .eq("status", "approved")
        .eq("id", identifier)
        .maybeSingle()).catch((error) => ({ data: null, error }));
    }
    if (result.error) {
      console.error("MCP package SSR load failed:", result.error.message);
      return loadMcpSnapshot(identifier);
    }
    if (!result.data) return null;
    const row = result.data as RegistryRow;
    return {
      ...mcpSummary(row),
      longDescription: optionalString(row.long_description),
      readmeContent: optionalString(row.readme_content),
      status: optionalString(row.status),
    };
  },
);

export const loadSkill = cache(
  async (identifier: string): Promise<SkillDetail | null | undefined> => {
    const supabase = client();
    if (!supabase) return loadSkillSnapshot(identifier);
    const names = [identifier];
    const slashName = identifier.replace(/^([^-]+)-(.+)$/, "$1/$2");
    if (slashName !== identifier) names.push(slashName);

    let row: RegistryRow | null = null;
    for (const name of names) {
      const result = await withRegistryTimeout(supabase
        .from("skills")
        .select("*")
        .eq("status", "approved")
        .eq("name", name)
        .maybeSingle()).catch((error) => ({ data: null, error }));
      if (result.error) {
        console.error("Skill SSR load failed:", result.error.message);
        return loadSkillSnapshot(identifier);
      }
      if (result.data) {
        row = result.data as RegistryRow;
        break;
      }
    }
    if (!row && UUID_PATTERN.test(identifier)) {
      const result = await withRegistryTimeout(supabase
        .from("skills")
        .select("*")
        .eq("status", "approved")
        .eq("id", identifier)
        .maybeSingle()).catch((error) => ({ data: null, error }));
      if (result.error) {
        console.error("Skill SSR load failed:", result.error.message);
        return loadSkillSnapshot(identifier);
      }
      row = result.data as RegistryRow | null;
    }
    if (!row) return null;
    return {
      ...skillSummary(row),
      longDescription: optionalString(row.long_description),
      readmeContent: optionalString(row.readme_content),
      authorUrl: normalizePublicHttpsUrl(row.author_url),
      compatibleRobots: stringList(row.compatible_robots),
      status: optionalString(row.status),
    };
  },
);
