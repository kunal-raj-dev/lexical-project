import { describe, it, expect, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import { scanRouter } from "../src/routes/scan.routes.js";
import { scanStore } from "../src/storage/memory.store.js";
import { fixStore } from "../src/services/fix-store.service.js";
import { clustererService } from "../src/services/clusterer.service.js";
import { UnifiedFinding } from "../src/types/finding.types.js";
import { ScanRecord, DEFAULT_SCAN_VERSIONS } from "../src/types/scan.types.js";
import { ClusterFixSchema } from "../src/types/cluster-fix.schema.js";

const app = express();
app.use(express.json());
app.use(scanRouter);

describe("Milestone 3 End-to-End Integration Suite", () => {
  const testScanId = "scan_test_m3_integration";

  const sampleFindings: UnifiedFinding[] = [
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
      id: "seo_viewport",
      fingerprint: "lh:meta-viewport:vp-1",
      source: "lighthouse",
      ruleId: "meta-viewport",
      category: "seo",
      severity: "serious",
      title: "Has a <meta name=\"viewport\"> tag with width or initial-scale",
      description: "A viewport meta tag optimizes mobile accessibility",
      selectors: ["head > meta[name=viewport]"],
      htmlSnippets: ['<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">'],
      occurrences: 1,
      manualReviewRequired: false
    }
  ];

  beforeEach(async () => {
    await fixStore.clear();

    const clusters = clustererService.clusterFindings(sampleFindings);

    const record: ScanRecord = {
      scanId: testScanId,
      requestId: "req_test_123",
      url: "https://example.com",
      device: "desktop",
      status: "COMPLETED",
      capabilities: {
        axeAccessibility: true,
        lighthouseAccessibility: true,
        lighthouseSeo: true,
        lighthousePerformance: true,
        customSeo: true,
        screenshots: false,
        consoleLogs: false,
        networkLogs: false,
        domSnapshot: false
      },
      metadata: {
        url: "https://example.com",
        device: "desktop",
        viewport: { width: 1440, height: 900 },
        userAgent: "AccessiFixBot/0.1",
        startedAt: new Date().toISOString()
      },
      versions: DEFAULT_SCAN_VERSIONS,
      metrics: {
        queueWaitMs: 0,
        browserLaunchMs: 0,
        navigationMs: 0,
        axeMs: 0,
        lighthouseMs: 0,
        seoMs: 0,
        artifactWriteMs: 0,
        totalMs: 1200
      },
      warnings: [],
      timeline: [],
      scores: {
        lighthouse: { accessibility: 80, seo: 90, performance: 85 }
      },
      findings: sampleFindings,
      clusters
    };

    await scanStore.create(record);
  });

  it("should return root-cause clusters with correct instanceCount and priority score via GET /clusters", async () => {
    const res = await request(app).get(`/api/v1/scans/${testScanId}/clusters`);

    expect(res.status).toBe(200);
    expect(res.body.scanId).toBe(testScanId);
    expect(res.body.clusters).toBeDefined();
    expect(res.body.clusters.length).toBe(2);

    const buttonCluster = res.body.clusters.find((c: any) => c.ruleIds.includes("button-name"));
    expect(buttonCluster).toBeDefined();
    // Total instances = 5 + 4 = 9
    expect(buttonCluster.instanceCount).toBe(9);
    expect(buttonCluster.label).toBe("Possible Shared Component");
    expect(buttonCluster.priority).toBe("critical");
    expect(buttonCluster.priorityScore).toBe(100);
    expect(buttonCluster.priorityReason).toContain("affects 9 detected instances");
    expect(buttonCluster.sourceMode).toBe("rendered-url");
  });

  it("should generate a valid fix recommendation passing Zod validation via POST /clusters/:clusterId/fix", async () => {
    const clustersRes = await request(app).get(`/api/v1/scans/${testScanId}/clusters`);
    const buttonCluster = clustersRes.body.clusters[0];

    const fixRes = await request(app).post(`/api/v1/scans/${testScanId}/clusters/${buttonCluster.id}/fix`);

    expect(fixRes.status).toBe(200);
    expect(fixRes.body.clusterId).toBe(buttonCluster.id);
    expect(fixRes.body.recommendation).toBeDefined();
    expect(fixRes.body.cached).toBe(false);
    expect(["COMPLETED", "FALLBACK"]).toContain(fixRes.body.status);

    // Validate recommendation using Zod schema
    const parseResult = ClusterFixSchema.safeParse(fixRes.body.recommendation);
    expect(parseResult.success).toBe(true);
    expect(fixRes.body.recommendation.title).toBeTruthy();
    expect(fixRes.body.recommendation.beforeCode).toBeTruthy();
    expect(fixRes.body.recommendation.afterCode).toBeTruthy();
  });

  it("should hit FixStore cache on duplicate fix request", async () => {
    const clustersRes = await request(app).get(`/api/v1/scans/${testScanId}/clusters`);
    const cluster = clustersRes.body.clusters[0];

    // First call (cache miss)
    const firstRes = await request(app).post(`/api/v1/scans/${testScanId}/clusters/${cluster.id}/fix`);
    expect(firstRes.body.cached).toBe(false);

    // Second call (cache hit)
    const secondRes = await request(app).post(`/api/v1/scans/${testScanId}/clusters/${cluster.id}/fix`);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.cached).toBe(true);
    expect(secondRes.body.recommendation.title).toBe(firstRes.body.recommendation.title);
  });

  it("should return 404 for unknown scan or unknown cluster", async () => {
    const unknownScanRes = await request(app).get("/api/v1/scans/scan_non_existent/clusters");
    expect(unknownScanRes.status).toBe(404);

    const unknownClusterRes = await request(app).post(`/api/v1/scans/${testScanId}/clusters/cluster_non_existent/fix`);
    expect(unknownClusterRes.status).toBe(404);
  });
});
