import { UnifiedFinding, FindingSeverity } from "../types/finding.types.js";
import { RootCauseCluster, ClusterPriority, ClusterLabel } from "../types/cluster.types.js";

export class ClustererService {
  /**
   * Main entry point: Clusters unified findings into deterministic RootCauseCluster[]
   */
  clusterFindings(findings: UnifiedFinding[]): RootCauseCluster[] {
    if (!findings || findings.length === 0) return [];

    const findingMap = new Map<string, UnifiedFinding>();
    findings.forEach((f) => findingMap.set(f.id, f));

    // Group findings by deterministic cluster key
    const rawGroups = new Map<string, UnifiedFinding[]>();

    for (const finding of findings) {
      const groupKey = this.computeGroupKey(finding);
      if (!rawGroups.has(groupKey)) {
        rawGroups.set(groupKey, []);
      }
      rawGroups.get(groupKey)!.push(finding);
    }

    const clusters: RootCauseCluster[] = [];
    let clusterIndex = 1;

    for (const [fingerprint, groupFindings] of rawGroups.entries()) {
      const primaryFinding = this.selectPrimaryFinding(groupFindings);
      const category = primaryFinding.category;

      // Extract all unique rule IDs, selectors, and resources across group
      const ruleIds = Array.from(new Set(groupFindings.map((f) => f.ruleId)));
      const rawSelectors = Array.from(
        new Set(groupFindings.flatMap((f) => f.selectors || []))
      );
      const selectors = Array.from(
        new Set(rawSelectors.map((s) => this.normalizeSelectorPattern(s)))
      );
      const resources = Array.from(
        new Set(
          groupFindings.map((f) => this.extractResourceUrl(f)).filter(Boolean) as string[]
        )
      );

      // Compute total instanceCount = sum of occurrences across all member findings
      const instanceCount = groupFindings.reduce(
        (sum, f) => sum + (f.occurrences || 1),
        0
      );

      // Determine confidence level and confidence score
      const confidenceLevel = this.determineConfidenceLevel(groupFindings, selectors, resources);
      const confidence = confidenceLevel === "high" ? 0.95 : confidenceLevel === "medium" ? 0.75 : 0.5;

      // Severity is highest severity among member findings
      const severity = this.determineHighestSeverity(groupFindings);

      // Deterministic priority score and priority mapping
      const { priorityScore, priority } = this.calculatePriority(ruleIds, instanceCount, confidenceLevel);
      const priorityReason = this.buildPriorityReason(category, ruleIds, instanceCount, confidenceLevel);

      // Cluster label
      const label = this.determineClusterLabel(category, ruleIds, selectors, resources, instanceCount);

      // Fixability
      const fixability = this.determineFixability(ruleIds);

      const cluster: RootCauseCluster = {
        id: `cluster_${category.substring(0, 3)}_${clusterIndex++}`,
        fingerprint,
        label,
        category,
        findingIds: groupFindings.map((f) => f.id),
        instanceCount,
        ruleIds,
        selectors,
        resources,
        confidence,
        confidenceLevel,
        severity,
        priority,
        priorityScore,
        priorityReason,
        fixability,
        sourceMode: "rendered-url"
      };

      clusters.push(cluster);
    }

    // Sort clusters by priorityScore descending
    return clusters.sort((a, b) => b.priorityScore - a.priorityScore);
  }

  /**
   * Deterministic grouping key formula: category|ruleFamily|normalizedSelectorPattern|resourceFamily
   */
  private computeGroupKey(finding: UnifiedFinding): string {
    const category = finding.category;

    // Document Metadata Grouping
    if (this.isMetadataRule(finding.ruleId)) {
      return `${category}|document-metadata|head`;
    }

    // Resource Bottleneck Grouping
    const resourceUrl = this.extractResourceUrl(finding);
    if (resourceUrl) {
      const hostname = this.extractHostname(resourceUrl);
      const resourceFamily = this.extractResourceFamily(resourceUrl);
      return `${category}|resource|${hostname}|${resourceFamily}`;
    }

    // Selector Pattern Grouping
    const primarySelector = finding.selectors?.[0] || "";
    const normalizedSelector = this.normalizeSelectorPattern(primarySelector);

    return `${category}|${finding.ruleId}|${normalizedSelector}`;
  }

  /**
   * Normalizes selector strings (e.g., button#btn-1 -> button#btn-*, .product-101 -> .product-*)
   */
  normalizeSelectorPattern(selector: string): string {
    if (!selector) return "generic";
    return selector
      .replace(/(#[\w-]*?)\d+/g, "$1*")
      .replace(/(\.[\w-]*?)\d+/g, "$1*")
      .replace(/\[data-[\w-]+?=.*?\]/g, "[data-*]")
      .replace(/>\s*[\w-]+?:nth-child\(\d+\)/g, "> *:nth-child(*)")
      .replace(/>\s*:nth-of-type\(\d+\)/g, "> *:nth-of-type(*)");
  }

  private isMetadataRule(ruleId: string): boolean {
    const metadataRules = new Set([
      "document-title",
      "meta-description",
      "html-has-lang",
      "html-lang-valid",
      "meta-viewport",
      "canonical-url",
      "robots-meta"
    ]);
    return metadataRules.has(ruleId);
  }

  private extractResourceUrl(finding: UnifiedFinding): string | null {
    if (finding.ruleId.includes("resource") || finding.ruleId.includes("image") || finding.ruleId.includes("font") || finding.ruleId.includes("javascript") || finding.ruleId.includes("css")) {
      const snippet = finding.htmlSnippets?.[0] || "";
      const match = snippet.match(/(?:src|href)=["']([^"']+)["']|(https?:\/\/[^\s"']+)/i);
      const url = match ? (match[1] || match[2]) : null;
      if (url && (url.startsWith("http://") || url.startsWith("https://"))) {
        return url;
      }
    }
    return null;
  }

  private extractHostname(urlStr: string): string {
    try {
      const parsed = new URL(urlStr);
      return parsed.hostname;
    } catch {
      return "external-domain";
    }
  }

  private extractResourceFamily(urlStr: string): string {
    if (urlStr.includes(".css")) return "css";
    if (urlStr.includes(".js")) return "js";
    if (urlStr.includes("font")) return "font";
    if (urlStr.match(/\.(png|jpg|jpeg|webp|svg|gif)$/i)) return "image";
    return "static-asset";
  }

  private determineConfidenceLevel(
    findings: UnifiedFinding[],
    selectors: string[],
    resources: string[]
  ): "high" | "medium" | "low" {
    if (findings.length === 1 && (selectors.length > 0 || resources.length > 0)) {
      return "high";
    }
    if (findings.every((f) => f.ruleId === findings[0]?.ruleId)) {
      return "high";
    }
    if (resources.length > 0) {
      return "medium";
    }
    return "medium";
  }

  private determineHighestSeverity(findings: UnifiedFinding[]): FindingSeverity {
    const rank: Record<FindingSeverity, number> = {
      critical: 4,
      serious: 3,
      moderate: 2,
      minor: 1,
      info: 0
    };

    let highest: FindingSeverity = "minor";
    let highestScore = 0;

    for (const f of findings) {
      const score = rank[f.severity] || 0;
      if (score > highestScore) {
        highestScore = score;
        highest = f.severity;
      }
    }

    return highest;
  }

  /**
   * Rule-family base priority formula:
   * rawScore = min(100, (basePriority[ruleId] ?? 40) + min(instanceCount, 20) * 3)
   * priorityScore = round(rawScore * confidenceMultiplier[confidenceLevel])
   */
  calculatePriority(
    ruleIds: string[],
    instanceCount: number,
    confidenceLevel: "high" | "medium" | "low"
  ): { priorityScore: number; priority: ClusterPriority } {
    const basePriorityMap: Record<string, number> = {
      "meta-viewport": 85,
      "button-name": 80,
      "image-alt": 70,
      "color-contrast": 75,
      "dom-size": 70,
      "mainthread-work-breakdown": 65,
      "unused-javascript": 65,
      "render-blocking-resources": 70,
      "font-display": 40,
      "document-title": 75,
      "html-has-lang": 75,
      "meta-description": 45
    };

    const confidenceMultiplier = {
      high: 1.0,
      medium: 0.8,
      low: 0.6
    } as const;

    const primaryRule = ruleIds[0] || "";
    const baseScore = basePriorityMap[primaryRule] ?? 40;
    const instanceBoost = Math.min(instanceCount, 20) * 3;
    const rawScore = Math.min(100, baseScore + instanceBoost);

    const priorityScore = Math.round(rawScore * confidenceMultiplier[confidenceLevel]);

    let priority: ClusterPriority = "low";
    if (priorityScore >= 85) {
      priority = "critical";
    } else if (priorityScore >= 65) {
      priority = "high";
    } else if (priorityScore >= 40) {
      priority = "medium";
    } else {
      priority = "low";
    }

    return { priorityScore, priority };
  }

  buildPriorityReason(
    category: string,
    ruleIds: string[],
    instanceCount: number,
    confidenceLevel: "high" | "medium" | "low"
  ): string {
    if (ruleIds.some((r) => this.isMetadataRule(r))) {
      return "Multiple document-level metadata rules evaluated in the document head.";
    }

    if (instanceCount > 1) {
      return `This ${category} pattern affects ${instanceCount} detected instances across the page.`;
    }

    if (ruleIds.some((r) => r === "dom-size" || r === "render-blocking-resources" || r === "mainthread-work-breakdown")) {
      return "This structural issue affects the page as a whole, even though it has one diagnostic finding.";
    }

    return `One page-level ${category} issue was detected; no repeated pattern was confirmed.`;
  }

  private determineClusterLabel(
    category: string,
    ruleIds: string[],
    selectors: string[],
    resources: string[],
    instanceCount: number
  ): ClusterLabel {
    if (ruleIds.some((r) => this.isMetadataRule(r))) {
      return "Document Metadata";
    }
    if (resources.length > 0) {
      return "Resource Bottleneck";
    }
    if (category === "performance") {
      return "Performance Diagnostic";
    }
    if (instanceCount >= 2 && selectors.length > 1) {
      return "Likely Shared Pattern";
    }
    if (instanceCount >= 2) {
      return "Possible Shared Component";
    }
    return "Single Finding";
  }

  private determineFixability(ruleIds: string[]): "deterministic" | "ai-assisted" | "manual-review" {
    const deterministicRules = new Set(["meta-viewport", "html-has-lang", "font-display", "document-title"]);
    const manualReviewRules = new Set(["image-alt", "button-name", "link-name", "meta-description", "color-contrast"]);

    if (ruleIds.some((r) => deterministicRules.has(r))) {
      return "deterministic";
    }
    if (ruleIds.some((r) => manualReviewRules.has(r))) {
      return "manual-review";
    }
    return "ai-assisted";
  }

  private selectPrimaryFinding(findings: UnifiedFinding[]): UnifiedFinding {
    return findings[0]!;
  }
}

export const clustererService = new ClustererService();
