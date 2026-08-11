import { describe, expect, it } from "vitest";
import { NormalizerService } from "../src/services/normalizer.service.js";
import { createFindingFingerprint } from "../src/utils/fingerprints.js";

describe("NormalizerService & Fingerprints Unit Tests", () => {
  const normalizer = new NormalizerService();

  it("generates deterministic collision-safe SHA-256 fingerprints", () => {
    const fp1 = createFindingFingerprint({
      category: "accessibility",
      ruleId: "button-name",
      selectors: ["#submit-btn"],
      route: "/"
    });

    const fp2 = createFindingFingerprint({
      category: "accessibility",
      ruleId: "button-name",
      selectors: ["#submit-btn"],
      route: "/"
    });

    expect(fp1).toBe(fp2);
    expect(fp1).toHaveLength(20);
  });

  it("normalizes axe violations into UnifiedFinding array", () => {
    const mockAxeData = {
      violations: [
        {
          id: "image-alt",
          help: "Images must have alternate text",
          description: "Ensures <img> elements have alternate text",
          impact: "critical",
          helpUrl: "https://dequeuniversity.com/rules/axe/4.10/image-alt",
          nodes: [{ target: ["img#hero"], html: '<img src="hero.png">' }]
        }
      ],
      incomplete: [],
      passesCount: 10,
      inapplicableCount: 5
    };

    const findings = normalizer.normalizeAxeViolations(mockAxeData as any);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toHaveProperty("source", "axe");
    expect(findings[0]).toHaveProperty("category", "accessibility");
    expect(findings[0]).toHaveProperty("severity", "critical");
    expect(findings[0]?.selectors).toContain("img#hero");
    expect(findings[0]?.fingerprint).toBeDefined();
  });

  it("normalizes failing Lighthouse performance/SEO audits into UnifiedFinding array", () => {
    const mockLighthouseData = {
      scores: { accessibility: 91, performance: 38, seo: 100 },
      failingAudits: [
        {
          id: "render-blocking-resources",
          category: "performance" as const,
          title: "Eliminate render-blocking resources",
          description: "Resources are blocking the first paint of your page.",
          score: 0.2,
          details: {
            items: [
              { url: "https://example.com/styles.css", snippet: '<link rel="stylesheet" href="styles.css">' }
            ]
          }
        }
      ]
    };

    const findings = normalizer.normalizeLighthouseAudits(mockLighthouseData as any);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toHaveProperty("source", "lighthouse");
    expect(findings[0]).toHaveProperty("category", "performance");
    expect(findings[0]).toHaveProperty("ruleId", "render-blocking-resources");
    expect(findings[0]).toHaveProperty("severity", "moderate");
    expect(findings[0]?.fingerprint).toBeDefined();
  });
});
