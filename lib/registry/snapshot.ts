import "server-only";

import snapshot from "@/content/registry-snapshot.json";
import type { RegistryKind } from "./discovery";

interface SnapshotRow {
  id: string;
  name: string;
  display_name?: string;
  description: string;
  author_name: string;
  github_repo_url: string;
  github_stars: number;
  category: string;
  tags: string[];
  status: string;
  version?: string;
}

export const registrySnapshotDate = snapshot.date;
export const registrySnapshotHeaders = {
  "X-Registry-Source": "snapshot",
  "X-Registry-Snapshot-Date": registrySnapshotDate,
  "Cache-Control": "no-store",
};

export function acceptsRegistrySnapshot(headers: Headers) {
  // Authenticated API callers reconcile IDs and writes against the live database.
  return !headers.has("x-api-key") && !headers.has("authorization");
}

export function registrySnapshotRows(kind: RegistryKind): readonly SnapshotRow[] {
  return snapshot[kind];
}

export function findRegistrySnapshotRow(kind: RegistryKind, names: string[]): SnapshotRow | undefined {
  for (const name of names) {
    const row = registrySnapshotRows(kind).find((item) => item.name === name || item.id === name);
    if (row) return row;
  }
}
