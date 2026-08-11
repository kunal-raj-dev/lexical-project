import { ScanMetadata, ScanVersions, ScanMetrics, ScanWarning, TimelineEvent, ScanScores, ScanStatistics, EvidenceManifest, ScanCapabilities } from "./scan.types.js";
import { ScanStage } from "./status.types.js";
import { UnifiedFinding } from "./finding.types.js";
import { RootCauseCluster } from "./cluster.types.js";

export type ScanRequest = {
  scanId: string;
  url: string;
  device: "desktop" | "mobile";
  signal?: AbortSignal;
};

export type RawAnalyzerOutput = {
  axe?: unknown;
  lighthouse?: unknown;
  seo?: unknown;
};

export type ScanEngineResult = {
  finalUrl: string;
  capabilities: ScanCapabilities;
  metadata: ScanMetadata;
  versions: ScanVersions;
  metrics: ScanMetrics;
  warnings: ScanWarning[];
  timeline: TimelineEvent[];
  scores: ScanScores;
  findings: UnifiedFinding[];
  clusters?: RootCauseCluster[];
  statistics: ScanStatistics;
  evidence: EvidenceManifest;
  raw?: RawAnalyzerOutput;
};

export type ScanEngineCallbacks = {
  onStage?: (stage: ScanStage) => void | Promise<void>;
  onWarning?: (warning: ScanWarning) => void | Promise<void>;
};

export interface ScanEngine {
  run(request: ScanRequest, callbacks?: ScanEngineCallbacks): Promise<ScanEngineResult>;
}
