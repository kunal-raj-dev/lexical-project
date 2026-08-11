import { FindingCategory, FindingSeverity } from "./finding.types.js";
import { ClusterFixRecommendation } from "./cluster-fix.schema.js";

export type ClusterLabel =
  | "Likely Shared Pattern"
  | "Possible Shared Component"
  | "Resource Bottleneck"
  | "Document Metadata"
  | "Performance Diagnostic"
  | "Single Finding";

export type ClusterPriority = "critical" | "high" | "medium" | "low";

export type RepoSourceMatch = {
  clusterId?: string;
  findingIds?: string[];
  filePath: string;
  lineNumber: number;
  matchedSnippet: string;
  matchReason: string;
  confidence: "high" | "medium" | "low";
  commitSha: string;
};

export type RootCauseCluster = {
  id: string;
  fingerprint: string;

  label: ClusterLabel;
  category: FindingCategory;

  findingIds: string[];
  instanceCount: number; // Sum of occurrences across all member findings

  ruleIds: string[];
  selectors: string[];
  resources: string[];

  confidence: number;
  confidenceLevel: "high" | "medium" | "low";

  severity: FindingSeverity;
  priority: ClusterPriority;
  priorityScore: number;
  priorityReason: string;

  fixability: "deterministic" | "ai-assisted" | "manual-review";

  sourceMode: "rendered-url" | "source";
  sourceMatches?: RepoSourceMatch[];
};

export type FixCacheKey = string;

export type CachedClusterFix = {
  cacheKey: FixCacheKey;
  scanId: string;
  clusterFingerprint: string;
  provider: "gemini" | "openai" | "fallback";
  model?: string;
  engineVersion: string;
  rulesVersion: string;
  recommendation: ClusterFixRecommendation;
  createdAt: string;
  expiresAt?: string;
};

export type ClusterFixStatus =
  | "CREATED"
  | "GENERATING"
  | "COMPLETED"
  | "FALLBACK"
  | "FAILED";

export type ClusterFixResponse = {
  clusterId: string;
  fingerprint: string;
  status: ClusterFixStatus;
  provider: "gemini" | "openai" | "fallback";
  model?: string;
  cached: boolean;
  sourceMode?: "rendered-url" | "source";
  patchType?: "suggestion" | "contextual";
  sourceLocation?: {
    filePath: string;
    lineNumber: number;
    commitSha: string;
    confidence: "high" | "medium" | "low";
  };
  recommendation: ClusterFixRecommendation;
};
