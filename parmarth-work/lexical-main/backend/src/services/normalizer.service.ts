import { FindingSeverity, UnifiedFinding } from "../types/finding.types.js";
import { createFindingFingerprint } from "../utils/fingerprints.js";
import { AxeResultData } from "../analyzers/axe.analyzer.js";
import { SeoInspectionResult } from "../analyzers/seo.analyzer.js";
import { LighthouseResultData } from "../analyzers/lighthouse.analyzer.js";

const LIGHTHOUSE_SEVERITY_MAP: Record<string, FindingSeverity> = {
  "render-blocking-resources": "moderate",
  "unused-javascript": "moderate",
  "unused-css-rules": "minor",
  "duplicated-javascript": "minor",
  "uses-long-cache-ttl": "minor",
  "dom-size": "moderate",
  "bootup-time": "moderate",
  "mainthread-work-breakdown": "moderate",
  "third-party-summary": "minor",
  "offscreen-images": "minor",
  "unminified-css": "minor",
  "unminified-javascript": "minor",
  "uses-optimized-images": "minor",
  "uses-text-compression": "moderate"
};

function getLighthouseSeverity(auditId: string, score: number | null): FindingSeverity {
  const mapped = LIGHTHOUSE_SEVERITY_MAP[auditId];
  if (mapped) {
    if (score === 0 && auditId === "render-blocking-resources") {
      return "serious";
    }
    return mapped;
  }
  if (score === 0 || score === null) return "moderate";
  if (score < 0.5) return "moderate";
  return "minor";
}

function normalizeAxeImpact(impact?: string | null): FindingSeverity {
  switch (impact) {
    case "critical":
      return "critical";
    case "serious":
      return "serious";
    case "moderate":
      return "moderate";
    case "minor":
      return "minor";
    default:
      return "info";
  }
}

export class NormalizerService {
  normalizeAxeViolations(axeData?: AxeResultData): UnifiedFinding[] {
    if (!axeData || !axeData.violations) return [];

    return axeData.violations.map((violation, index) => {
      const nodes = violation.nodes || [];
      const selectors: string[] = [];
      const htmlSnippets: string[] = [];

      for (const node of nodes) {
        if (node.target && Array.isArray(node.target)) {
          selectors.push(...node.target);
        }
        if (node.html) {
          htmlSnippets.push(node.html);
        }
      }

      const ruleId = violation.id || `axe-rule-${index}`;
      const fingerprint = createFindingFingerprint({
        category: "accessibility",
        ruleId,
        selectors,
        context: violation.help
      });

      return {
        id: `axe-${ruleId}-${index}`,
        fingerprint,
        source: "axe",
        category: "accessibility",
        ruleId,
        title: violation.help || violation.id || "Accessibility Rule Failure",
        description: violation.description || "",
        severity: normalizeAxeImpact(violation.impact),
        selectors,
        htmlSnippets,
        helpUrl: violation.helpUrl,
        occurrences: Math.max(nodes.length, 1),
        manualReviewRequired: false
      };
    });
  }

  normalizeSeoFindings(seoData?: SeoInspectionResult): UnifiedFinding[] {
    if (!seoData) return [];
    const findings: UnifiedFinding[] = [];

    if (!seoData.title.exists) {
      const fingerprint = createFindingFingerprint({
        category: "seo",
        ruleId: "missing-title",
        selectors: ["head > title"],
        context: "Page title tag missing"
      });
      findings.push({
        id: "seo-missing-title",
        fingerprint,
        source: "custom",
        category: "seo",
        ruleId: "missing-title",
        title: "Page is missing a title tag",
        description: "Screen readers and search engine crawlers rely on the document title tag to describe page context.",
        severity: "serious",
        selectors: ["head > title"],
        htmlSnippets: [],
        occurrences: 1,
        manualReviewRequired: false
      });
    }

    if (!seoData.description.exists) {
      const fingerprint = createFindingFingerprint({
        category: "seo",
        ruleId: "missing-meta-description",
        selectors: ['meta[name="description"]'],
        context: "Page meta description missing"
      });
      findings.push({
        id: "seo-missing-description",
        fingerprint,
        source: "custom",
        category: "seo",
        ruleId: "missing-meta-description",
        title: "Page is missing a meta description",
        description: "Meta descriptions summarize page content for search engines and accessibility sharing.",
        severity: "moderate",
        selectors: ['meta[name="description"]'],
        htmlSnippets: [],
        occurrences: 1,
        manualReviewRequired: false
      });
    }

    if (!seoData.language.exists) {
      const fingerprint = createFindingFingerprint({
        category: "seo",
        ruleId: "missing-html-lang",
        selectors: ["html"],
        context: "Document html lang attribute missing"
      });
      findings.push({
        id: "seo-missing-html-lang",
        fingerprint,
        source: "custom",
        category: "seo",
        ruleId: "missing-html-lang",
        title: "Document <html> element is missing a lang attribute",
        description: "Screen readers rely on the html lang attribute to load proper voice synthesizers and pronunciation rules.",
        severity: "serious",
        selectors: ["html"],
        htmlSnippets: [],
        occurrences: 1,
        manualReviewRequired: false
      });
    }

    if (seoData.headings.h1Count === 0) {
      const fingerprint = createFindingFingerprint({
        category: "seo",
        ruleId: "missing-h1-heading",
        selectors: ["body"],
        context: "Missing primary H1 heading"
      });
      findings.push({
        id: "seo-missing-h1",
        fingerprint,
        source: "custom",
        category: "seo",
        ruleId: "missing-h1-heading",
        title: "Page is missing a primary <h1> heading",
        description: "Assistive technology users rely on a single primary H1 heading to navigate document structure.",
        severity: "moderate",
        selectors: ["body"],
        htmlSnippets: [],
        occurrences: 1,
        manualReviewRequired: false
      });
    }

    return findings;
  }

  normalizeLighthouseAudits(lighthouseData?: LighthouseResultData): UnifiedFinding[] {
    if (!lighthouseData || !lighthouseData.failingAudits) return [];

    return lighthouseData.failingAudits.map((audit, index) => {
      const selectors: string[] = [];
      const htmlSnippets: string[] = [];

      if (audit.details && Array.isArray(audit.details.items)) {
        for (const item of audit.details.items) {
          if (item.node && item.node.selector) {
            selectors.push(item.node.selector);
          }
          if (item.node && item.node.snippet) {
            htmlSnippets.push(item.node.snippet);
          } else if (item.snippet) {
            htmlSnippets.push(item.snippet);
          } else if (item.url) {
            htmlSnippets.push(`Resource: ${item.url}`);
          }
        }
      }

      const ruleId = audit.id || `lh-audit-${index}`;
      const severity = getLighthouseSeverity(ruleId, audit.score);
      const fingerprint = createFindingFingerprint({
        category: audit.category,
        ruleId,
        selectors,
        context: audit.title
      });

      return {
        id: `lh-${audit.category}-${ruleId}-${index}`,
        fingerprint,
        source: "lighthouse",
        category: audit.category,
        ruleId,
        title: audit.title || "Lighthouse Audit Opportunity",
        description: audit.description ? audit.description.replace(/\[(.*?)\]\(.*?\)/g, "$1").replace(/\s+\.\s*$/, ".").trim() : "",
        severity,
        selectors: selectors.slice(0, 5),
        htmlSnippets: htmlSnippets.slice(0, 5),
        occurrences: Math.max(audit.details?.items?.length || 1, 1),
        manualReviewRequired: false
      };
    });
  }

  normalizeAll(data: { axe?: AxeResultData; seo?: SeoInspectionResult; lighthouse?: LighthouseResultData }): UnifiedFinding[] {
    const axeFindings = this.normalizeAxeViolations(data.axe);
    const seoFindings = this.normalizeSeoFindings(data.seo);
    const lhFindings = this.normalizeLighthouseAudits(data.lighthouse);
    return [...axeFindings, ...lhFindings, ...seoFindings];
  }
}

export const normalizerService = new NormalizerService();
