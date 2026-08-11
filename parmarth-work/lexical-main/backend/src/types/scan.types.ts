import { ScanStatus, ScanStage } from "./status.types.js";
import { UnifiedFinding } from "./finding.types.js";
import { RootCauseCluster } from "./cluster.types.js";

export type ScanCapabilities = {
  axeAccessibility: boolean;
  lighthouseAccessibility: boolean;
  lighthouseSeo: boolean;
  lighthousePerformance: boolean;
  customSeo: boolean;
  screenshots: boolean;
  consoleLogs: boolean;
  networkLogs: boolean;
  domSnapshot: boolean;
};

export type ScanMetadata = {
  url: string;
  finalUrl?: string;
  device: "desktop" | "mobile";
  viewport: {
    width: number;
    height: number;
  };
  userAgent: string;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
};

export type ScanVersions = {
  engine: string;
  playwright: string;
  chromium: string;
  axe: string;
  lighthouse: string;
  seoRules: string;
};

export const DEFAULT_SCAN_VERSIONS: ScanVersions = {
  engine: "PlaywrightScanEngine/0.1.0",
  playwright: "1.49.x",
  chromium: "Chromium 138",
  axe: "4.10.x",
  lighthouse: "12.3.x",
  seoRules: "2026.08.08"
};

export type ScanMetrics = {
  queueWaitMs: number;
  browserLaunchMs: number;
  navigationMs: number;
  axeMs: number;
  lighthouseMs: number;
  seoMs: number;
  artifactWriteMs: number;
  totalMs: number;
};

export type ScanWarning = {
  code: string;
  message: string;
  timestamp: string;
};

export type TimelineEvent = {
  stage: ScanStage;
  status: "started" | "completed" | "failed";
  timestamp: string;
  durationMs?: number;
};

export type ScanScores = {
  lighthouse: {
    accessibility: number | null;
    seo: number | null;
    performance: number | null;
  };
};

export type ScanStatistics = {
  domNodes: number;
  images: number;
  scripts: number;
  stylesheets: number;
  networkRequests: number;
  consoleErrors: number;
  failedRequests: number;
  totalScanTimeMs: number;
};

export type EvidenceManifest = {
  scanId?: string;
  manifest: string;
  hero?: string;
  fullPage?: string;
  dom?: string;
  console?: string;
  network?: string;
  files: {
    hero?: string;
    fullPage?: string;
    dom?: string;
    console?: string;
    network?: string;
  };
  routes?: {
    hero?: string;
    fullPage?: string;
    dom?: string;
    manifest?: string;
  };
};

export type ScanRecord = {
  scanId: string;
  requestId: string;
  url: string;
  finalUrl?: string;
  device: "desktop" | "mobile";

  status: ScanStatus;
  stage?: ScanStage;

  capabilities: ScanCapabilities;
  metadata: ScanMetadata;
  versions: ScanVersions;
  metrics: ScanMetrics;
  warnings: ScanWarning[];
  timeline: TimelineEvent[];

  scores?: ScanScores;
  findings?: UnifiedFinding[];
  clusters?: RootCauseCluster[];
  statistics?: ScanStatistics;

  evidence?: EvidenceManifest;

  error?: {
    code: string;
    message: string;
  };
};
