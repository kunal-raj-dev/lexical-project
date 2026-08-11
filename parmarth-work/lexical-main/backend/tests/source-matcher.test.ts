import { describe, it, expect } from "vitest";
import path from "node:path";
import { matchClusterToSource } from "../src/services/source-matcher.service.js";
import { RootCauseCluster } from "../src/types/cluster.types.js";
import { UnifiedFinding } from "../src/types/finding.types.js";

describe("source-matcher.service Unit Suite", () => {
  const fixtureDir = path.resolve("tests", "fixtures", "repository");

  it("should match button-name cluster to IconButton.tsx line with high confidence", async () => {
    const dummyCluster: RootCauseCluster = {
      id: "cluster_acc_0",
      fingerprint: "fp_button_icon",
      label: "Likely Shared Pattern",
      category: "accessibility",
      findingIds: ["f1"],
      instanceCount: 3,
      ruleIds: ["button-name"],
      selectors: ["button.icon-button"],
      resources: [],
      confidence: 0.9,
      confidenceLevel: "high",
      severity: "critical",
      priority: "critical",
      priorityScore: 90,
      priorityReason: "High impact",
      fixability: "manual-review",
      sourceMode: "rendered-url"
    };

    const dummyFindings: UnifiedFinding[] = [
      {
        id: "f1",
        scanId: "scan_123",
        ruleId: "button-name",
        category: "accessibility",
        severity: "critical",
        title: "Buttons must have discernible text",
        description: "Button lacks text or aria-label",
        source: "axe",
        occurrences: 3,
        selectors: ["button.icon-button"],
        htmlSnippets: ['<button class="icon-button">'],
        fingerprint: "fp_button_icon"
      }
    ];

    const matches = await matchClusterToSource(dummyCluster, dummyFindings, fixtureDir, "abc12345");

    expect(matches.length).toBeGreaterThan(0);
    const topMatch = matches[0];
    expect(topMatch.filePath).toContain("IconButton.tsx");
    expect(topMatch.lineNumber).toBe(5);
    expect(topMatch.matchedSnippet).toContain('className="icon-button"');
    expect(topMatch.confidence).toBe("high");
    expect(topMatch.commitSha).toBe("abc12345");
  });
});
