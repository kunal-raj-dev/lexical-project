import { Page } from "playwright";

export type SeoInspectionResult = {
  title: {
    value?: string;
    exists: boolean;
    length: number;
    status: "good" | "warning" | "missing";
  };
  description: {
    exists: boolean;
    length: number;
    status: "good" | "warning" | "missing";
  };
  canonical: {
    value?: string;
    exists: boolean;
  };
  language: {
    value?: string;
    exists: boolean;
  };
  viewport: {
    exists: boolean;
  };
  headings: {
    h1Count: number;
  };
};

export class SeoAnalyzer {
  async analyze(page: Page): Promise<SeoInspectionResult> {
    return page.evaluate(() => {
      const titleText = document.title ? document.title.trim() : "";
      const descMeta = document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() || "";
      const canonicalHref = document.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim() || undefined;
      const htmlLang = document.documentElement.getAttribute("lang")?.trim() || undefined;
      const viewportContent = document.querySelector('meta[name="viewport"]')?.getAttribute("content")?.trim();
      const h1Count = document.querySelectorAll("h1").length;

      let titleStatus: "good" | "warning" | "missing" = "good";
      if (!titleText) {
        titleStatus = "missing";
      } else if (titleText.length < 10 || titleText.length > 70) {
        titleStatus = "warning";
      }

      let descStatus: "good" | "warning" | "missing" = "good";
      if (!descMeta) {
        descStatus = "missing";
      } else if (descMeta.length < 50 || descMeta.length > 160) {
        descStatus = "warning";
      }

      return {
        title: {
          value: titleText || undefined,
          exists: titleText.length > 0,
          length: titleText.length,
          status: titleStatus
        },
        description: {
          exists: descMeta.length > 0,
          length: descMeta.length,
          status: descStatus
        },
        canonical: {
          value: canonicalHref,
          exists: Boolean(canonicalHref)
        },
        language: {
          value: htmlLang,
          exists: Boolean(htmlLang)
        },
        viewport: {
          exists: Boolean(viewportContent)
        },
        headings: {
          h1Count
        }
      };
    });
  }
}
