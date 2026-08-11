import { describe, it, expect } from "vitest";
import { ClustererService } from "../src/services/clusterer.service.js";
import { UnifiedFinding } from "../src/types/finding.types.js";

describe("ClustererService Unit Suite", () => {
  const clusterer = new ClustererService();

  it("should aggregate total instanceCount as sum of occurrences across member findings", () => {
    const findings: UnifiedFinding[] = [
      {
        id: "axe_btn_1",
        fingerprint: "axe:button-name:btn-1",
        source: "axe",
        ruleId: "button-name",
        category: "accessibility",
        severity: "critical",
        title: "Buttons must have discernible text",
        description: "Ensures buttons have discernible text",
        selectors: ["button#icon-btn-1"],
        htmlSnippets: ["<button id='icon-btn-1'></button>"],
        occurrences: 5,
        manualReviewRequired: false
      },
      {
        id: "axe_btn_2",
        fingerprint: "axe:button-name:btn-2",
        source: "axe",
        ruleId: "button-name",
        category: "accessibility",
        severity: "critical",
        title: "Buttons must have discernible text",
        description: "Ensures buttons have discernible text",
        selectors: ["button#icon-btn-2"],
        htmlSnippets: ["<button id='icon-btn-2'></button>"],
        occurrences: 4,
        manualReviewRequired: false
      },
      {
        id: "axe_btn_3",
        fingerprint: "axe:button-name:btn-3",
        source: "axe",
        ruleId: "button-name",
        category: "accessibility",
        severity: "critical",
        title: "Buttons must have discernible text",
        description: "Ensures buttons have discernible text",
        selectors: ["button#icon-btn-3"],
        htmlSnippets: ["<button id='icon-btn-3'></button>"],
        occurrences: 3,
        manualReviewRequired: false
      }
    ];

    const clusters = clusterer.clusterFindings(findings);

    expect(clusters.length).toBe(1);
    expect(clusters[0].ruleIds).toContain("button-name");
    // Total instance count must equal 5 + 4 + 3 = 12
    expect(clusters[0].instanceCount).toBe(12);
    expect(clusters[0].findingIds.length).toBe(3);
  });

  it("should normalize selector patterns into representative wildcards", () => {
    const findings: UnifiedFinding[] = [
      {
        id: "axe_img_1",
        fingerprint: "axe:image-alt:img-1",
        source: "axe",
        ruleId: "image-alt",
        category: "accessibility",
        severity: "critical",
        title: "Images must have alt text",
        description: "Ensures <img> elements have alt text",
        selectors: ["div.gallery > img#hero-1.avatar"],
        htmlSnippets: ["<img id='hero-1' class='avatar'>"],
        occurrences: 1,
        manualReviewRequired: true
      },
      {
        id: "axe_img_2",
        fingerprint: "axe:image-alt:img-2",
        source: "axe",
        ruleId: "image-alt",
        category: "accessibility",
        severity: "critical",
        title: "Images must have alt text",
        description: "Ensures <img> elements have alt text",
        selectors: ["div.gallery > img#hero-2.avatar"],
        htmlSnippets: ["<img id='hero-2' class='avatar'>"],
        occurrences: 1,
        manualReviewRequired: true
      }
    ];

    const clusters = clusterer.clusterFindings(findings);

    expect(clusters.length).toBe(1);
    expect(clusters[0].selectors.length).toBeGreaterThan(0);
    expect(clusters[0].selectors[0]).toContain("img#hero-*");
  });

  it("should group resource performance findings into Resource Bottleneck cluster", () => {
    const findings: UnifiedFinding[] = [
      {
        id: "lh_font_1",
        fingerprint: "lh:font-display:font-1",
        source: "lighthouse",
        ruleId: "font-display",
        category: "performance",
        severity: "moderate",
        title: "Ensure text remains visible during webfont load",
        description: "Leverage font-display",
        selectors: ["link[rel=stylesheet]"],
        htmlSnippets: ["Resource: https://fonts.googleapis.com/css2?family=Roboto"],
        occurrences: 1,
        manualReviewRequired: false
      },
      {
        id: "lh_font_2",
        fingerprint: "lh:font-display:font-2",
        source: "lighthouse",
        ruleId: "font-display",
        category: "performance",
        severity: "moderate",
        title: "Ensure text remains visible during webfont load",
        description: "Leverage font-display",
        selectors: ["link[rel=stylesheet]"],
        htmlSnippets: ["Resource: https://fonts.googleapis.com/css2?family=Outfit"],
        occurrences: 1,
        manualReviewRequired: false
      }
    ];

    const clusters = clusterer.clusterFindings(findings);
    expect(clusters.length).toBe(1);
    expect(clusters[0].label).toBe("Resource Bottleneck");
    expect(clusters[0].resources).toContain("https://fonts.googleapis.com/css2?family=Roboto");
  });

  it("should group document metadata findings into Document Metadata cluster", () => {
    const findings: UnifiedFinding[] = [
      {
        id: "seo_title",
        fingerprint: "lh:document-title:doc-1",
        source: "lighthouse",
        ruleId: "document-title",
        category: "seo",
        severity: "serious",
        title: "Document does not have a title element",
        description: "Title is required for SEO",
        selectors: ["head"],
        htmlSnippets: ["<head></head>"],
        occurrences: 1,
        manualReviewRequired: false
      },
      {
        id: "seo_meta_desc",
        fingerprint: "lh:meta-description:meta-1",
        source: "lighthouse",
        ruleId: "meta-description",
        category: "seo",
        severity: "serious",
        title: "Document does not have a meta description",
        description: "Meta description helps search snippets",
        selectors: ["head"],
        htmlSnippets: ["<head></head>"],
        occurrences: 1,
        manualReviewRequired: false
      }
    ];

    const clusters = clusterer.clusterFindings(findings);
    expect(clusters.length).toBe(1);
    expect(clusters[0].label).toBe("Document Metadata");
    expect(clusters[0].category).toBe("seo");
  });

  it("should calculate priority score deterministically based on rule family base priority and instance count", () => {
    const result1 = clusterer.calculatePriority(["button-name"], 12, "high");
    expect(result1.priorityScore).toBe(100);
    expect(result1.priority).toBe("critical");

    const result2 = clusterer.calculatePriority(["font-display"], 1, "low");
    expect(result2.priorityScore).toBe(26);
    expect(result2.priority).toBe("low");

    const reason = clusterer.buildPriorityReason("accessibility", ["button-name"], 12, "high");
    expect(reason).toBe("This accessibility pattern affects 12 detected instances across the page.");
  });
});
