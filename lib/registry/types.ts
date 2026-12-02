export interface McpPackageSummary {
  id: string;
  name: string;
  description: string;
  authorName: string;
  githubRepoUrl?: string;
  githubUpdatedAt?: string;
  lastSyncedAt?: string;
  officialPublisher: boolean;
  manifestValidated: boolean;
  manifestValidatedAt?: string;
  manifestValidationEvidence?: string;
  manifestValidationEvidenceUrl?: string;
  category?: string;
  robotType?: string;
  version?: string;
  githubStars?: number;
  viewsCount?: number;
  tags?: string[];
  tools?: { name: string; description: string }[];
}

export interface McpPackageDetail extends McpPackageSummary {
  snapshotDate?: string;
  longDescription?: string;
  readmeContent?: string;
  status?: string;
}

export interface SkillSummary {
  id: string;
  name: string;
  displayName?: string;
  description: string;
  authorName: string;
  githubRepoUrl?: string;
  githubUpdatedAt?: string;
  lastSyncedAt?: string;
  officialPublisher: boolean;
  category?: string;
  version?: string;
  githubStars?: number;
  viewsCount?: number;
  rating?: number;
  robotTypes?: string[];
  tags?: string[];
  dependencies?: string[];
}

export interface SkillDetail extends SkillSummary {
  snapshotDate?: string;
  longDescription?: string;
  readmeContent?: string;
  authorUrl?: string;
  compatibleRobots?: string[];
  status?: string;
}

export interface RegistryLoad<T> {
  snapshotDate?: string;
  items: T[];
  available: boolean;
}
