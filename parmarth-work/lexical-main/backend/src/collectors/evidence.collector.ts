import { Page } from "playwright";
import { env } from "../config/env.js";
import { writeArtifactFile, writeManifest } from "../storage/artifact.store.js";
import { EvidenceManifest, ScanWarning } from "../types/scan.types.js";

export type ConsoleMessageEntry = {
  type: "log" | "info" | "warning" | "error" | "debug";
  text: string;
  location?: string;
};

export type FailedRequestEntry = {
  url: string;
  method: string;
  resourceType: string;
  failureText?: string;
};

export type FailedResponseEntry = {
  url: string;
  status: number;
  resourceType: string;
};

export type CapturedEvidenceData = {
  heroScreenshotPath?: string;
  fullPageScreenshotPath?: string;
  domSnapshotPath?: string;
  consoleMessages: ConsoleMessageEntry[];
  failedRequests: FailedRequestEntry[];
  failedResponses: FailedResponseEntry[];
  domNodesCount: number;
  imagesCount: number;
  scriptsCount: number;
  stylesheetsCount: number;
  warnings: ScanWarning[];
  manifest: EvidenceManifest;
};

export class EvidenceCollector {
  private consoleMessages: ConsoleMessageEntry[] = [];
  private failedRequests: FailedRequestEntry[] = [];
  private failedResponses: FailedResponseEntry[] = [];

  attachListeners(page: Page): void {
    page.on("console", (msg) => {
      this.consoleMessages.push({
        type: msg.type() as ConsoleMessageEntry["type"],
        text: msg.text(),
        location: msg.location().url ? `${msg.location().url}:${msg.location().lineNumber}` : undefined
      });
    });

    page.on("requestfailed", (request) => {
      this.failedRequests.push({
        url: request.url(),
        method: request.method(),
        resourceType: request.resourceType(),
        failureText: request.failure()?.errorText
      });
    });

    page.on("response", (response) => {
      if (response.status() >= 400) {
        this.failedResponses.push({
          url: response.url(),
          status: response.status(),
          resourceType: response.request().resourceType()
        });
      }
    });
  }

  async capture(scanId: string, page: Page): Promise<CapturedEvidenceData> {
    const warnings: ScanWarning[] = [];
    const files: Record<string, string> = {};

    // Screenshots
    try {
      const heroBuffer = await page.screenshot({ fullPage: false, type: "png" });
      await writeArtifactFile(scanId, "hero.png", heroBuffer);
      files.heroScreenshot = "hero.png";
    } catch {
      warnings.push({
        code: "HERO_SCREENSHOT_FAILED",
        message: "Viewport hero screenshot capture failed.",
        timestamp: new Date().toISOString()
      });
    }

    try {
      const fullPageBuffer = await page.screenshot({ fullPage: true, type: "png" });
      await writeArtifactFile(scanId, "full-page.png", fullPageBuffer);
      files.fullPageScreenshot = "full-page.png";
    } catch {
      warnings.push({
        code: "FULL_SCREENSHOT_FAILED",
        message: "Full-page screenshot capture failed.",
        timestamp: new Date().toISOString()
      });
    }

    // DOM Snapshot with size ceiling check
    let domNodesCount = 0;
    let imagesCount = 0;
    let scriptsCount = 0;
    let stylesheetsCount = 0;

    try {
      const stats = await page.evaluate(() => ({
        domNodes: document.getElementsByTagName("*").length,
        images: document.getElementsByTagName("img").length,
        scripts: document.getElementsByTagName("script").length,
        stylesheets: document.querySelectorAll('link[rel="stylesheet"]').length
      }));
      domNodesCount = stats.domNodes;
      imagesCount = stats.images;
      scriptsCount = stats.scripts;
      stylesheetsCount = stats.stylesheets;

      const rawHtml = await page.content();
      let finalHtml = rawHtml;

      if (Buffer.byteLength(rawHtml, "utf-8") > env.MAX_DOM_SNAPSHOT_BYTES) {
        finalHtml = Buffer.from(rawHtml, "utf-8")
          .subarray(0, env.MAX_DOM_SNAPSHOT_BYTES)
          .toString("utf-8");
        warnings.push({
          code: "DOM_SNAPSHOT_TRUNCATED",
          message: `Rendered DOM HTML exceeded artifact size limit of ${env.MAX_DOM_SNAPSHOT_BYTES} bytes and was truncated safely.`,
          timestamp: new Date().toISOString()
        });
      }

      await writeArtifactFile(scanId, "dom.html", finalHtml);
      files.domSnapshot = "dom.html";
    } catch {
      warnings.push({
        code: "DOM_SNAPSHOT_FAILED",
        message: "Rendered DOM snapshot capture failed.",
        timestamp: new Date().toISOString()
      });
    }

    // Console logs & Network logs JSON
    if (this.consoleMessages.length > 0) {
      await writeArtifactFile(scanId, "console.json", JSON.stringify(this.consoleMessages, null, 2));
      files.consoleMessages = "console.json";
    }

    if (this.failedRequests.length > 0 || this.failedResponses.length > 0) {
      await writeArtifactFile(scanId, "network.json", JSON.stringify({
        failedRequests: this.failedRequests,
        failedResponses: this.failedResponses
      }, null, 2));
      files.networkLogs = "network.json";
    }

    const manifest = await writeManifest(scanId, files);

    return {
      heroScreenshotPath: files.heroScreenshot,
      fullPageScreenshotPath: files.fullPageScreenshot,
      domSnapshotPath: files.domSnapshot,
      consoleMessages: this.consoleMessages,
      failedRequests: this.failedRequests,
      failedResponses: this.failedResponses,
      domNodesCount,
      imagesCount,
      scriptsCount,
      stylesheetsCount,
      warnings,
      manifest
    };
  }
}
