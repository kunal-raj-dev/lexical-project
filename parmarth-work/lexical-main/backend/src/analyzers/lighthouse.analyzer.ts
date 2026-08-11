import { launch, LaunchedChrome } from "chrome-launcher";
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { logger } from "../utils/logger.js";
import { ScanScores } from "../types/scan.types.js";

export type LighthouseAuditItem = {
  id: string;
  category: "performance" | "seo" | "accessibility";
  title: string;
  description: string;
  score: number | null;
  scoreDisplayMode?: string;
  details?: any;
};

export type LighthouseResultData = {
  scores: ScanScores["lighthouse"];
  failingAudits: LighthouseAuditItem[];
  rawSummary?: any;
};

export class LighthouseAnalyzer {
  async analyze(url: string): Promise<LighthouseResultData> {
    let chrome: LaunchedChrome | undefined = undefined;

    try {
      chrome = await launch({
        chromePath: chromium.executablePath(),
        chromeFlags: [
          "--headless=new",
          "--no-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--disable-software-rasterizer"
        ]
      });

      const options = {
        port: chrome.port,
        output: "json" as const,
        logLevel: "error" as const,
        onlyCategories: ["accessibility", "seo", "performance"],
        formFactor: "desktop" as const,
        maxWaitForFcp: 30000,
        maxWaitForLoad: 45000,
        screenEmulation: {
          mobile: false,
          width: 1440,
          height: 900,
          deviceScaleFactor: 1
        }
      };

      const runnerResult = await lighthouse(url, options);

      if (!runnerResult || !runnerResult.lhr) {
        throw new Error("Lighthouse audit yielded empty result report");
      }

      const lhr = runnerResult.lhr;

      const extractScore = (category?: { score?: number | null }): number | null => {
        if (!category || category.score === null || category.score === undefined) return null;
        return Math.round(category.score * 100);
      };

      const scores = {
        accessibility: extractScore(lhr.categories?.accessibility),
        seo: extractScore(lhr.categories?.seo),
        performance: extractScore(lhr.categories?.performance)
      };

      const IGNORED_METRIC_IDS = new Set([
        "first-contentful-paint",
        "largest-contentful-paint",
        "total-blocking-time",
        "cumulative-layout-shift",
        "speed-index",
        "interactive",
        "max-potential-fid",
        "largest-contentful-paint-element",
        "layout-shifts"
      ]);

      // Extract failing diagnostics and load opportunities for performance and SEO
      const failingAudits: LighthouseAuditItem[] = [];
      const categories = lhr.categories || {};

      for (const [catName, catObj] of Object.entries(categories)) {
        if (!catObj || !Array.isArray(catObj.auditRefs)) continue;
        if (catName !== "performance" && catName !== "seo") continue;
        const validCategory = catName as "performance" | "seo";

        for (const ref of catObj.auditRefs) {
          if (ref.group === "metrics") continue;
          if (IGNORED_METRIC_IDS.has(ref.id)) continue;
          if (ref.id.endsWith("-insight")) continue;

          const audit = lhr.audits?.[ref.id];
          if (!audit) continue;

          // Process diagnostic audits scored below 0.9 (90%)
          if (
            audit.scoreDisplayMode !== "notApplicable" &&
            audit.scoreDisplayMode !== "informative" &&
            audit.score !== null &&
            audit.score < 0.9
          ) {
            failingAudits.push({
              id: audit.id,
              category: validCategory,
              title: audit.title || ref.id,
              description: audit.description || "",
              score: audit.score,
              scoreDisplayMode: audit.scoreDisplayMode,
              details: audit.details
            });
          }
        }
      }

      const rawSummary = {
        lighthouseVersion: lhr.lighthouseVersion,
        fetchTime: lhr.fetchTime,
        categories: {
          accessibility: lhr.categories?.accessibility?.score,
          seo: lhr.categories?.seo?.score,
          performance: lhr.categories?.performance?.score
        }
      };

      return {
        scores,
        failingAudits,
        rawSummary
      };
    } finally {
      if (chrome) {
        try {
          await chrome.kill();
        } catch (err: unknown) {
          logger.warn({ err }, "Non-fatal error killing Lighthouse Chrome instance");
        }
      }
    }
  }
}
