import { ScanEngine, ScanEngineCallbacks, ScanEngineResult, ScanRequest } from "../types/scan-engine.types.js";
import { ScanCapabilities, ScanMetrics, ScanScores, ScanVersions, ScanWarning, TimelineEvent, DEFAULT_SCAN_VERSIONS } from "../types/scan.types.js";
import { ScanStage } from "../types/status.types.js";
import { AppError } from "../utils/errors.js";
import { createBrowserContext, launchBrowser, navigateAndStabilize } from "./browser.service.js";
import { EvidenceCollector } from "../collectors/evidence.collector.js";
import { AxeAnalyzer } from "../analyzers/axe.analyzer.js";
import { SeoAnalyzer } from "../analyzers/seo.analyzer.js";
import { LighthouseAnalyzer } from "../analyzers/lighthouse.analyzer.js";
import { NormalizerService } from "./normalizer.service.js";
import { ClustererService, clustererService } from "./clusterer.service.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new AppError("TIMEOUT", "The scan exceeded maximum allowed duration limit", 504);
  }
}

export class PlaywrightScanEngine implements ScanEngine {
  constructor(
    private readonly axeAnalyzer: AxeAnalyzer = new AxeAnalyzer(),
    private readonly lighthouseAnalyzer: LighthouseAnalyzer = new LighthouseAnalyzer(),
    private readonly seoAnalyzer: SeoAnalyzer = new SeoAnalyzer(),
    private readonly normalizer: NormalizerService = new NormalizerService(),
    private readonly clusterer: ClustererService = clustererService
  ) {}

  async run(request: ScanRequest, callbacks?: ScanEngineCallbacks): Promise<ScanEngineResult> {
    const startedAtTime = Date.now();
    const timeline: TimelineEvent[] = [];
    const warnings: ScanWarning[] = [];

    const capabilities: ScanCapabilities = {
      axeAccessibility: false,
      lighthouseAccessibility: false,
      lighthouseSeo: false,
      lighthousePerformance: false,
      customSeo: false,
      screenshots: false,
      consoleLogs: false,
      networkLogs: false,
      domSnapshot: false
    };

    const metrics: ScanMetrics = {
      queueWaitMs: 0,
      browserLaunchMs: 0,
      navigationMs: 0,
      axeMs: 0,
      lighthouseMs: 0,
      seoMs: 0,
      artifactWriteMs: 0,
      totalMs: 0
    };

    const recordStage = async (stage: ScanStage, fn: () => Promise<void>): Promise<number> => {
      throwIfAborted(request.signal);
      const stageStart = Date.now();
      timeline.push({ stage, status: "started", timestamp: new Date().toISOString() });
      await callbacks?.onStage?.(stage);

      try {
        await fn();
        const durationMs = Date.now() - stageStart;
        timeline.push({ stage, status: "completed", timestamp: new Date().toISOString(), durationMs });
        return durationMs;
      } catch (err) {
        const durationMs = Date.now() - stageStart;
        timeline.push({ stage, status: "failed", timestamp: new Date().toISOString(), durationMs });
        throw err;
      }
    };

    let browserLaunchMs = 0;
    const launchStart = Date.now();
    const browser = await launchBrowser();
    browserLaunchMs = Date.now() - launchStart;
    metrics.browserLaunchMs = browserLaunchMs;

    const context = await createBrowserContext(browser, request.device);

    let finalUrl = request.url;
    let axeData: any = undefined;
    let seoData: any = undefined;
    let lighthouseData: any = undefined;
    let capturedEvidence: any = undefined;

    try {
      const page = await context.newPage();
      const collector = new EvidenceCollector();
      collector.attachListeners(page);

      // NAVIGATING
      metrics.navigationMs = await recordStage("NAVIGATING", async () => {
        const navResult = await navigateAndStabilize(page, request.url, env.SCAN_TIMEOUT_MS);
        finalUrl = navResult.finalUrl;
        if (!navResult.networkIdleAchieved) {
          warnings.push({
            code: "NETWORK_IDLE_TIMEOUT",
            message: "Page network requests did not settle completely before scan stabilization buffer.",
            timestamp: new Date().toISOString()
          });
        }
      });

      // CAPTURING_EVIDENCE
      metrics.artifactWriteMs = await recordStage("CAPTURING_EVIDENCE", async () => {
        capturedEvidence = await collector.capture(request.scanId, page);
        if (capturedEvidence.heroScreenshotPath) capabilities.screenshots = true;
        if (capturedEvidence.consoleMessages.length > 0) capabilities.consoleLogs = true;
        if (capturedEvidence.failedRequests.length > 0 || capturedEvidence.failedResponses.length > 0) capabilities.networkLogs = true;
        if (capturedEvidence.domSnapshotPath) capabilities.domSnapshot = true;
        if (capturedEvidence.warnings.length > 0) {
          warnings.push(...capturedEvidence.warnings);
        }
      });

      // RUNNING_AXE
      metrics.axeMs = await recordStage("RUNNING_AXE", async () => {
        axeData = await this.axeAnalyzer.analyze(page);
        capabilities.axeAccessibility = true;
      });

      // RUNNING_SEO
      metrics.seoMs = await recordStage("RUNNING_SEO", async () => {
        seoData = await this.seoAnalyzer.analyze(page);
        capabilities.customSeo = true;
      });

      // RUNNING_LIGHTHOUSE
      metrics.lighthouseMs = await recordStage("RUNNING_LIGHTHOUSE", async () => {
        try {
          throwIfAborted(request.signal);
          lighthouseData = await this.lighthouseAnalyzer.analyze(finalUrl);
          if (lighthouseData.scores.accessibility !== null) capabilities.lighthouseAccessibility = true;
          if (lighthouseData.scores.seo !== null) capabilities.lighthouseSeo = true;
          if (lighthouseData.scores.performance !== null) capabilities.lighthousePerformance = true;
        } catch (lhErr) {
          const detail = lhErr instanceof Error ? lhErr.message : String(lhErr);
          logger.warn({ scanId: request.scanId, err: lhErr }, "Non-fatal error running Lighthouse audit");
          warnings.push({
            code: "LIGHTHOUSE_UNAVAILABLE",
            message: `Lighthouse audit unavailable: ${detail}`,
            timestamp: new Date().toISOString()
          });
        }
      });

      // SAVING_RESULTS & Normalization
      throwIfAborted(request.signal);
      const unifiedFindings = this.normalizer.normalizeAll({ axe: axeData, seo: seoData, lighthouse: lighthouseData });
      const clusters = this.clusterer.clusterFindings(unifiedFindings);

      const scores: ScanScores = {
        lighthouse: {
          accessibility: lighthouseData?.scores?.accessibility ?? null,
          seo: lighthouseData?.scores?.seo ?? null,
          performance: lighthouseData?.scores?.performance ?? null
        }
      };

      const versions: ScanVersions = DEFAULT_SCAN_VERSIONS;

      const statistics = {
        domNodes: capturedEvidence?.domNodesCount || 0,
        images: capturedEvidence?.imagesCount || 0,
        scripts: capturedEvidence?.scriptsCount || 0,
        stylesheets: capturedEvidence?.stylesheetsCount || 0,
        networkRequests: (capturedEvidence?.failedRequests.length || 0) + (capturedEvidence?.failedResponses.length || 0),
        consoleErrors: capturedEvidence?.consoleMessages.filter((m: any) => m.type === "error").length || 0,
        failedRequests: capturedEvidence?.failedRequests.length || 0,
        totalScanTimeMs: Date.now() - startedAtTime
      };

      metrics.totalMs = Date.now() - startedAtTime;

      const metadata = {
        url: request.url,
        finalUrl,
        device: request.device,
        viewport: request.device === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        userAgent: `AccessiFixBot/0.1 (${request.device})`,
        startedAt: new Date(startedAtTime).toISOString(),
        completedAt: new Date().toISOString(),
        durationMs: metrics.totalMs
      };

      return {
        finalUrl,
        capabilities,
        metadata,
        versions,
        metrics,
        warnings,
        timeline,
        scores,
        findings: unifiedFindings,
        clusters,
        statistics,
        evidence: capturedEvidence?.manifest || { manifest: "" },
        raw: env.STORE_RAW_ANALYZER_OUTPUT ? {
          axe: axeData,
          lighthouse: lighthouseData?.rawSummary,
          seo: seoData
        } : undefined
      };
    } finally {
      await context.close().catch(() => undefined);
    }
  }
}
