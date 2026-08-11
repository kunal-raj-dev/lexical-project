import { Request, Response, NextFunction } from "express";
import { createScanSchema } from "../schemas/scan.schema.js";
import { validateTargetUrl } from "../services/url-validator.service.js";
import { executeScanJob } from "../services/scan-runner.service.js";
import { scanStore } from "../storage/memory.store.js";
import { aiFixService } from "../services/ai-fix.service.js";
import { fixStore } from "../services/fix-store.service.js";
import { env } from "../config/env.js";
import { getArtifactFilePath } from "../storage/artifact.store.js";
import { generateScanId } from "../utils/ids.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { validateAndParseGitHubUrl } from "../services/repo-validator.service.js";
import { executeSourceScanJob } from "../services/source-runner.service.js";
import { sourceScanStore } from "../storage/source-scan.store.js";
import { SourceScanRecord } from "../types/source-scan.types.js";
import { ScanRecord, DEFAULT_SCAN_VERSIONS } from "../types/scan.types.js";

export async function createScanHandler(
  req: Request & { requestId?: string },
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parseResult = createScanSchema.safeParse(req.body);

    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      throw new AppError("INVALID_URL", issue?.message || "Invalid scan request body", 400);
    }

    const { url, device } = parseResult.data;
    const validatedUrl = await validateTargetUrl(url);

    const requestId = req.requestId || "unknown";
    const scanId = generateScanId();

    const initialRecord: ScanRecord = {
      scanId,
      requestId,
      url: validatedUrl.toString(),
      device,
      status: "CREATED",
      capabilities: {
        axeAccessibility: false,
        lighthouseAccessibility: false,
        lighthouseSeo: false,
        lighthousePerformance: false,
        customSeo: false,
        screenshots: false,
        consoleLogs: false,
        networkLogs: false,
        domSnapshot: false
      },
      metadata: {
        url: validatedUrl.toString(),
        device,
        viewport: device === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        userAgent: `AccessiFixBot/0.1 (${device})`,
        startedAt: new Date().toISOString()
      },
      versions: DEFAULT_SCAN_VERSIONS,
      metrics: {
        queueWaitMs: 0,
        browserLaunchMs: 0,
        navigationMs: 0,
        axeMs: 0,
        lighthouseMs: 0,
        seoMs: 0,
        artifactWriteMs: 0,
        totalMs: 0
      },
      warnings: [],
      timeline: [{ stage: "VALIDATING", status: "completed", timestamp: new Date().toISOString() }]
    };

    await scanStore.create(initialRecord);

    // Asynchronous background execution with explicit error logging catch
    void executeScanJob(scanId, validatedUrl.toString(), device).catch((error) => {
      logger.error({ scanId, error }, "Unhandled async scan job failure");
    });

    res.status(202).json({
      requestId,
      scanId,
      status: "CREATED",
      pollUrl: `/api/v1/scans/${scanId}`
    });
  } catch (error) {
    next(error);
  }
}

export async function getScanHandler(
  req: Request & { requestId?: string },
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScanId = req.params.scanId;
    const scanId = Array.isArray(rawScanId) ? rawScanId[0] : rawScanId;

    if (!scanId || typeof scanId !== "string") {
      throw new AppError("INVALID_URL", "Scan ID parameter is required", 400);
    }

    const record = await scanStore.get(scanId);

    if (!record) {
      throw new AppError("NOT_FOUND", `Scan job '${scanId}' was not found or has expired`, 404);
    }

    res.status(200).json(record);
  } catch (error) {
    next(error);
  }
}

export async function getEvidenceArtifactHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScanId = req.params.scanId;
    const rawType = req.params.type;
    const scanId = Array.isArray(rawScanId) ? rawScanId[0] : rawScanId;
    const type = Array.isArray(rawType) ? rawType[0] : rawType;

    if (!scanId || typeof scanId !== "string" || !type || typeof type !== "string") {
      throw new AppError("INVALID_URL", "Scan ID and evidence type are required", 400);
    }

    const allowedTypes: Record<string, { file: string; mime: string }> = {
      hero: { file: "hero.png", mime: "image/png" },
      "full-page": { file: "full-page.png", mime: "image/png" },
      dom: { file: "dom.html", mime: "text/html; charset=utf-8" },
      manifest: { file: "manifest.json", mime: "application/json" },
      console: { file: "console.json", mime: "application/json" },
      network: { file: "network.json", mime: "application/json" }
    };

    const targetConfig = allowedTypes[type.toLowerCase()];
    if (!targetConfig) {
      throw new AppError("NOT_FOUND", `Evidence artifact type '${type}' is not recognized or allowed`, 404);
    }

    const artifactPath = await getArtifactFilePath(scanId, targetConfig.file);
    if (!artifactPath) {
      throw new AppError("NOT_FOUND", `Artifact '${targetConfig.file}' for scan '${scanId}' does not exist`, 404);
    }

    res.setHeader("Content-Type", targetConfig.mime);
    res.sendFile(artifactPath);
  } catch (error) {
    next(error);
  }
}

export async function getScanClustersHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScanId = req.params.scanId;
    const scanId = Array.isArray(rawScanId) ? rawScanId[0] : rawScanId;

    if (!scanId || typeof scanId !== "string") {
      throw new AppError("INVALID_URL", "Scan ID is required", 400);
    }

    const record = await scanStore.get(scanId);

    if (!record) {
      throw new AppError("NOT_FOUND", `Scan job '${scanId}' was not found or has expired`, 404);
    }

    const sourceRecord = await sourceScanStore.getByScanId(scanId);
    const enrichedClusters = (record.clusters || []).map((cluster) => {
      if (sourceRecord && sourceRecord.status === "COMPLETED") {
        const matchedForCluster = (sourceRecord.matches || []).filter((m) =>
          m.clusterId === cluster.id ||
          cluster.selectors.some((sel) => {
            const classesAndIds = (sel.match(/[.#][a-zA-Z0-9_-]+/g) || []).map((s) => s.substring(1));
            return classesAndIds.some((term) => term && (m.matchedSnippet.includes(term) || m.matchReason.includes(term)));
          })
        );

        if (matchedForCluster.length > 0) {
          return {
            ...cluster,
            sourceMode: "source" as const,
            sourceMatches: matchedForCluster
          };
        }
      }
      return cluster;
    });

    res.status(200).json({
      scanId: record.scanId,
      url: record.url,
      clusters: enrichedClusters
    });
  } catch (error) {
    next(error);
  }
}

export async function linkRepositoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScanId = req.params.scanId;
    const scanId = Array.isArray(rawScanId) ? rawScanId[0] : rawScanId;
    if (!scanId || typeof scanId !== "string") {
      throw new AppError("INVALID_URL", "Scan ID is required", 400);
    }

    const record = await scanStore.get(scanId);
    if (!record) {
      throw new AppError("NOT_FOUND", `Scan job '${scanId}' was not found or has expired`, 404);
    }

    if (record.status !== "COMPLETED") {
      throw new AppError("INVALID_URL", "A repository can only be linked after the URL scan has completed.", 409);
    }

    const existingSource = await sourceScanStore.getByScanId(scanId);
    if (existingSource) {
      throw new AppError("RATE_LIMITED", "A repository has already been linked for this scan.", 409);
    }

    const { repositoryUrl, branch } = req.body || {};
    const parsedRepo = validateAndParseGitHubUrl(repositoryUrl, branch);

    const sourceScanId = `source_${generateScanId().replace("scan_", "")}`;
    const sourceRecord: SourceScanRecord = {
      sourceScanId,
      scanId,
      repositoryUrl: parsedRepo.canonicalUrl,
      owner: parsedRepo.owner,
      repo: parsedRepo.repo,
      branch: parsedRepo.branch,
      commitSha: "resolving...",
      status: "CREATED",
      stage: undefined,
      progress: {
        filesDiscovered: 0,
        filesScanned: 0,
        candidateMatches: 0
      },
      matches: [],
      warnings: [],
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + env.SOURCE_WORKSPACE_TTL_MS
    };

    await sourceScanStore.create(sourceRecord);

    // Execute background source runner job asynchronously
    executeSourceScanJob(sourceScanId, scanId, parsedRepo).catch(() => undefined);

    res.status(202).json({
      sourceScanId,
      status: "CREATED",
      pollUrl: `/api/v1/scans/${scanId}/source`
    });
  } catch (error) {
    next(error);
  }
}

export async function getSourceScanStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScanId = req.params.scanId;
    const scanId = Array.isArray(rawScanId) ? rawScanId[0] : rawScanId;
    if (!scanId || typeof scanId !== "string") {
      throw new AppError("INVALID_URL", "Scan ID is required", 400);
    }

    const sourceRecord = await sourceScanStore.getByScanId(scanId);
    if (!sourceRecord) {
      throw new AppError("NOT_FOUND", `No repository linked for scan '${scanId}'`, 404);
    }

    const matches = sourceRecord.matches || [];
    const highCount = matches.filter((m) => m.confidence === "high").length;
    const mediumCount = matches.filter((m) => m.confidence === "medium").length;
    const lowCount = matches.filter((m) => m.confidence === "low").length;

    res.status(200).json({
      sourceScanId: sourceRecord.sourceScanId,
      status: sourceRecord.status,
      stage: sourceRecord.stage,
      progress: sourceRecord.progress,
      repository: {
        owner: sourceRecord.owner,
        repo: sourceRecord.repo,
        branch: sourceRecord.branch,
        commitSha: sourceRecord.commitSha
      },
      summary: {
        filesScanned: sourceRecord.progress.filesScanned,
        candidateMatches: matches.length,
        highConfidenceMatches: highCount,
        mediumConfidenceMatches: mediumCount,
        lowConfidenceMatches: lowCount
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function generateClusterFixHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScanId = req.params.scanId;
    const rawClusterId = req.params.clusterId;
    const scanId = Array.isArray(rawScanId) ? rawScanId[0] : rawScanId;
    const clusterId = Array.isArray(rawClusterId) ? rawClusterId[0] : rawClusterId;

    if (!scanId || typeof scanId !== "string" || !clusterId || typeof clusterId !== "string") {
      throw new AppError("INVALID_URL", "Scan ID and Cluster ID are required", 400);
    }

    const record = await scanStore.get(scanId);
    if (!record) {
      throw new AppError("NOT_FOUND", `Scan job '${scanId}' was not found or has expired`, 404);
    }

    const cluster = (record.clusters || []).find((c) => c.id === clusterId);
    if (!cluster) {
      throw new AppError("NOT_FOUND", `Cluster '${clusterId}' was not found in scan '${scanId}'`, 404);
    }

    const clusterFindings = (record.findings || []).filter((f) => cluster.findingIds.includes(f.id));

    const sourceRecord = await sourceScanStore.getByScanId(scanId);
    let targetCluster = cluster;
    if (sourceRecord && sourceRecord.status === "COMPLETED") {
      const matchedForCluster = (sourceRecord.matches || []).filter((m) =>
        m.clusterId === cluster.id ||
        cluster.selectors.some((sel) => {
          const classesAndIds = (sel.match(/[.#][a-zA-Z0-9_-]+/g) || []).map((s) => s.substring(1));
          return classesAndIds.some((term) => term && (m.matchedSnippet.includes(term) || m.matchReason.includes(term)));
        })
      );

      if (matchedForCluster.length > 0) {
        targetCluster = {
          ...cluster,
          sourceMode: "source",
          sourceMatches: matchedForCluster
        };
      }
    }

    const fixResponse = await aiFixService.getOrGenerateFix(scanId, targetCluster, clusterFindings, record.url);

    res.status(200).json(fixResponse);
  } catch (error) {
    next(error);
  }
}

export async function resetFixCacheHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (env.NODE_ENV === "production") {
      throw new AppError("RATE_LIMITED", "Cache reset is disabled in production", 403);
    }
    await fixStore.clear();
    res.status(200).json({ status: "SUCCESS", message: "FixStore cache cleared successfully" });
  } catch (error) {
    next(error);
  }
}
