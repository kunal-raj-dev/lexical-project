export type FindingCategory = "accessibility" | "seo" | "performance";

export type FindingSeverity = "critical" | "serious" | "moderate" | "minor" | "info";

export type UnifiedFinding = {
  id: string;
  fingerprint: string;
  source: "axe" | "lighthouse" | "custom";
  category: FindingCategory;
  ruleId: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  selectors: string[];
  htmlSnippets: string[];
  helpUrl?: string;
  occurrences: number;
  manualReviewRequired: boolean;
};
