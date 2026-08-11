import { env } from "../config/env.js";
import { scanSemaphore } from "../storage/semaphore.js";
import { scanStore, ScanStore } from "../storage/memory.store.js";
import { PlaywrightScanEngine } from "./playwright-engine.service.js";
import { ScanEngine } from "../types/scan-engine.types.js";
import { validateTargetUrl } from "./url-validator.service.js";
import { DnsResolver, productionDnsResolver } from "./dns.service.js";
import { logger } from "../utils/logger.js";
import { AppError } from "../utils/errors.js";

export type ScanDependencies = {
  urlValidator?: (url: string, dns?: DnsResolver) => Promise<URL>;
  dnsResolver?: DnsResolver;
  store?: ScanStore;
  engine?: ScanEngine;
};

export async function executeScanJob(
  scanId: string,
  rawUrl: string,
  device: "desktop" | "mobile" = "desktop",
  deps: ScanDependencies = {}
): Promise<void> {
  const store = deps.store || scanStore;
  const validator = deps.urlValidator || validateTargetUrl;
  const dnsResolver = deps.dnsResolver || productionDnsResolver;
  const engine = deps.engine || new PlaywrightScanEngine();

  const releaseSemaphore = await scanSemaphore.acquire();
  const controller = new AbortController();

  const globalTimeout = setTimeout(() => {
    controller.abort();
  }, env.MAX_SCAN_DURATION_MS);

  try {
    await store.update(scanId, {
      status: "SCANNING",
      stage: "VALIDATING"
    });

    // Independent security preflight re-validation
    const validatedUrl = await validator(rawUrl, dnsResolver);

    const result = await engine.run(
      {
        scanId,
        url: validatedUrl.toString(),
        device,
        signal: controller.signal
      },
      {
        onStage: async (stage) => {
          await store.update(scanId, {
            stage,
            status: stage === "RUNNING_LIGHTHOUSE" || stage === "SAVING_RESULTS" ? "ANALYZING" : "SCANNING"
          });
        }
      }
    );

    await store.complete(scanId, {
      finalUrl: result.finalUrl,
      capabilities: result.capabilities,
      metadata: result.metadata,
      versions: result.versions,
      metrics: result.metrics,
      warnings: result.warnings,
      timeline: result.timeline,
      scores: result.scores,
      findings: result.findings,
      clusters: result.clusters,
      statistics: result.statistics,
      evidence: result.evidence
    });

  } catch (error) {
    logger.error({ scanId, err: error }, "Scan job execution failed");

    let errCode = "INTERNAL_ERROR";
    let errMsg = "An unexpected error occurred during scan execution";

    if (error instanceof AppError) {
      errCode = error.code;
      errMsg = error.message;
    } else if (error instanceof Error) {
      if (error.name === "AbortError" || controller.signal.aborted) {
        errCode = "SCAN_TIMEOUT";
        errMsg = `Scan job exceeded maximum allowed duration of ${env.MAX_SCAN_DURATION_MS}ms`;
      } else {
        errMsg = error.message;
      }
    }

    await store.fail(scanId, errCode, errMsg).catch(() => undefined);
  } finally {
    clearTimeout(globalTimeout);
    releaseSemaphore();
  }
}
