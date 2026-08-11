import { RepoSourceMatch } from "./cluster.types.js";

export type SourceScanStatus =
  | "CREATED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED";

export type SourceScanStage =
  | "DOWNLOADING"
  | "EXTRACTING"
  | "MATCHING"
  | "SAVING_RESULTS";

export type SourceScanRecord = {
  sourceScanId: string;
  scanId: string;

  repositoryUrl: string;
  owner: string;
  repo: string;
  branch: string;
  commitSha: string;

  status: SourceScanStatus;
  stage?: SourceScanStage;

  progress: {
    filesDiscovered: number;
    filesScanned: number;
    candidateMatches: number;
  };

  matches: RepoSourceMatch[];
  warnings: string[];

  workspacePath?: string;
  createdAt: string;
  expiresAt: number;
};
