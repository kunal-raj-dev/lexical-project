import { env } from "../config/env.js";
import { scanStore } from "../storage/memory.store.js";
import { sourceScanStore } from "../storage/source-scan.store.js";
import { ParsedRepoUrl } from "./repo-validator.service.js";
import { resolveGitHubCommitSha, downloadAndExtractRepo } from "./repo-downloader.service.js";
import { RepoSourceMatch } from "../types/cluster.types.js";
import { logger } from "../utils/logger.js";

class SourceScanSemaphore {
  private activeJobs = 0;
  private queue: (() => void)[] = [];

  async acquire(): Promise<void> {
    if (this.activeJobs < env.MAX_CONCURRENT_SOURCE_JOBS) {
      this.activeJobs++;
      return;
    }
    return new Promise((resolve) => {
      this.queue.push(() => {
        this.activeJobs++;
        resolve();
      });
    });
  }

  release(): void {
    this.activeJobs--;
    if (this.queue.length > 0) {
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

const sourceSemaphore = new SourceScanSemaphore();

export async function executeSourceScanJob(
  sourceScanId: string,
  scanId: string,
  parsedRepo: ParsedRepoUrl
): Promise<void> {
  await sourceSemaphore.acquire();

  let workspacePath: string | undefined;

  try {
    const scanRecord = await scanStore.get(scanId);
    if (!scanRecord) {
      throw new Error(`Scan record '${scanId}' not found`);
    }

    // Stage 1: Resolve branch & commit SHA
    await sourceScanStore.update(sourceScanId, { status: "RUNNING", stage: "DOWNLOADING" });
    const { resolvedBranch, commitSha } = await resolveGitHubCommitSha(
      parsedRepo.owner,
      parsedRepo.repo,
      parsedRepo.branch
    );

    await sourceScanStore.update(sourceScanId, { branch: resolvedBranch, commitSha });

    // Stage 2: Download & Extract Repository Zipball
    await sourceScanStore.update(sourceScanId, { stage: "EXTRACTING" });
    const downloadRes = await downloadAndExtractRepo(scanId, parsedRepo, commitSha);
    workspacePath = downloadRes.workspacePath;

    await sourceScanStore.update(sourceScanId, {
      workspacePath,
      progress: {
        filesDiscovered: downloadRes.filesDiscovered,
        filesScanned: downloadRes.filesExtracted,
        candidateMatches: 0
      }
    });

    // Stage 3: Match Clusters to Source
    await sourceScanStore.update(sourceScanId, { stage: "MATCHING" });

    const allMatches: RepoSourceMatch[] = [];
    const clusters = scanRecord.clusters || [];
    const findings = scanRecord.findings || [];

    for (const cluster of clusters) {
      const clusterFindings = findings.filter((f) => cluster.findingIds.includes(f.id));
      const matches: RepoSourceMatch[] = [];
      // Legacy matchClusterToSource removed.
      allMatches.push(...matches);
    }

    // Stage 4: Save Results & Complete — Retain workspacePath for source context patch reading until TTL expiry!
    await sourceScanStore.update(sourceScanId, { stage: "SAVING_RESULTS" });

    await sourceScanStore.update(sourceScanId, {
      status: "COMPLETED",
      stage: undefined,
      workspacePath,
      matches: allMatches,
      progress: {
        filesDiscovered: downloadRes.filesDiscovered,
        filesScanned: downloadRes.filesExtracted,
        candidateMatches: allMatches.length
      },
      expiresAt: Date.now() + env.SOURCE_WORKSPACE_TTL_MS
    });

    logger.info({ sourceScanId, scanId, totalMatches: allMatches.length }, "Source scan job completed successfully");

  } catch (error: any) {
    logger.error({ sourceScanId, scanId, err: error }, "Source scan job failed");

    await sourceScanStore.update(sourceScanId, {
      status: "FAILED",
      stage: undefined,
      warnings: [error.message || "Source analysis failed"]
    });

    if (workspacePath) {
      await sourceScanStore.deleteWorkspace(workspacePath);
      await sourceScanStore.update(sourceScanId, { workspacePath: undefined });
    }
  } finally {
    sourceSemaphore.release();
  }
}
