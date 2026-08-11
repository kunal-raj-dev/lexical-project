import { describe, it, expect, beforeEach, vi } from "vitest";
import request from "supertest";
import path from "node:path";
import { app } from "../src/app.js";
import { scanStore } from "../src/storage/memory.store.js";
import { sourceScanStore } from "../src/storage/source-scan.store.js";
import * as downloader from "../src/services/repo-downloader.service.js";

async function waitForSourceScan(scanId: string, timeoutMs = 15_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const response = await request(app).get(`/api/v1/scans/${scanId}/source`);
    if (response.body.status === "COMPLETED" || response.body.status === "FAILED") {
      return response;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Source scan timed out after ${timeoutMs}ms`);
}

describe("Milestone 3.5 Source-Aware Integration Suite", () => {
  const testScanId = "scan_m35_test_001";
  const fixtureDir = path.resolve("tests", "fixtures", "repository");

  beforeEach(async () => {
    // Reset stores
    await sourceScanStore.delete("source_m35_test_001").catch(() => undefined);

    // Create completed runtime scan record
    await scanStore.create({
      scanId: testScanId,
      requestId: "req_m35_001",
      url: "https://example.com",
      device: "desktop",
      status: "COMPLETED",
      stage: "SAVING_RESULTS",
      capabilities: {
        axeAccessibility: true,
        lighthouseAccessibility: true,
        lighthouseSeo: true,
        lighthousePerformance: true,
        customSeo: true,
        screenshots: true,
        consoleLogs: true,
        networkLogs: true,
        domSnapshot: true
      },
      metadata: {
        url: "https://example.com",
        device: "desktop",
        viewport: { width: 1366, height: 768 },
        userAgent: "AccessiFixScanner/0.1",
        startedAt: new Date().toISOString()
      },
      versions: {
        engine: "0.1.0",
        playwright: "1.49.1",
        chromium: "130.0",
        axe: "4.10.1",
        lighthouse: "12.3.0",
        seoRules: "1.0.0"
      },
      metrics: {
        queueWaitMs: 10,
        browserLaunchMs: 50,
        navigationMs: 100,
        axeMs: 200,
        lighthouseMs: 300,
        seoMs: 50,
        artifactWriteMs: 20,
        totalMs: 730
      },
      warnings: [],
      timeline: [],
      clusters: [
        {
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
        }
      ],
      findings: [
        {
          id: "f1",
          fingerprint: "fp_button_icon",
          source: "axe",
          category: "accessibility",
          ruleId: "button-name",
          title: "Buttons must have discernible text",
          description: "Button lacks text",
          severity: "critical",
          selectors: ["button.icon-button"],
          htmlSnippets: ['<button class="icon-button">'],
          occurrences: 3,
          manualReviewRequired: false
        }
      ]
    });

    // Mock resolveGitHubCommitSha and downloadAndExtractRepo to use local fixture directory
    vi.spyOn(downloader, "resolveGitHubCommitSha").mockResolvedValue({
      resolvedBranch: "main",
      commitSha: "sha_abc123456789"
    });

    vi.spyOn(downloader, "downloadAndExtractRepo").mockResolvedValue({
      owner: "example",
      repo: "accessifix-demo",
      branch: "main",
      commitSha: "sha_abc123456789",
      workspacePath: fixtureDir,
      filesDiscovered: 5,
      filesExtracted: 3
    });
  });

  it("should asynchronously link repository via POST /link-repo and poll GET /source status", async () => {
    const linkRes = await request(app)
      .post(`/api/v1/scans/${testScanId}/link-repo`)
      .send({
        repositoryUrl: "https://github.com/example/accessifix-demo",
        branch: "main"
      });

    expect(linkRes.status).toBe(202);
    expect(linkRes.body.sourceScanId).toBeDefined();
    expect(linkRes.body.status).toBe("CREATED");

    // Safe bounded poll helper
    const statusRes = await waitForSourceScan(testScanId);

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe("COMPLETED");
    expect(statusRes.body.repository.commitSha).toBe("sha_abc123456789");
    expect(statusRes.body.summary.highConfidenceMatches).toBeGreaterThan(0);
  });

  it("should enrich GET /clusters with sourceMatches after repository is linked", async () => {
    await request(app)
      .post(`/api/v1/scans/${testScanId}/link-repo`)
      .send({ repositoryUrl: "https://github.com/example/accessifix-demo" });

    const statusRes = await waitForSourceScan(testScanId);
    expect(statusRes.body.status).toBe("COMPLETED");

    // Fetch clusters
    const clustersRes = await request(app).get(`/api/v1/scans/${testScanId}/clusters`);
    expect(clustersRes.status).toBe(200);
    const cluster = clustersRes.body.clusters[0];
    expect(cluster.sourceMode).toBe("source");
    expect(cluster.sourceMatches).toBeDefined();
    expect(cluster.sourceMatches[0].filePath).toContain("IconButton.tsx");
    expect(cluster.sourceMatches[0].commitSha).toBe("sha_abc123456789");
  });

  it("should generate contextual source fix with patchType contextual and sourceLocation metadata", async () => {
    await request(app)
      .post(`/api/v1/scans/${testScanId}/link-repo`)
      .send({ repositoryUrl: "https://github.com/example/accessifix-demo" });

    const statusRes = await waitForSourceScan(testScanId);
    expect(statusRes.body.status).toBe("COMPLETED");

    // Request fix
    const fixRes = await request(app).post(`/api/v1/scans/${testScanId}/clusters/cluster_acc_0/fix`);
    expect(fixRes.status).toBe(200);
    expect(fixRes.body.sourceMode).toBe("source");
    expect(fixRes.body.patchType).toBe("contextual");
    expect(fixRes.body.sourceLocation).toBeDefined();
    expect(fixRes.body.sourceLocation.filePath).toContain("IconButton.tsx");
    expect(fixRes.body.sourceLocation.commitSha).toBe("sha_abc123456789");
    expect(fixRes.body.sourceLocation.confidence).toMatch(/high|medium/);
  });
});
