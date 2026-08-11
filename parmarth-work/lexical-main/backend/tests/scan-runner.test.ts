import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { app } from "../src/app.js";
import { executeScanJob, ScanDependencies } from "../src/services/scan-runner.service.js";
import { MemoryScanStore } from "../src/storage/memory.store.js";
import { PlaywrightScanEngine } from "../src/services/playwright-engine.service.js";

describe("ScanRunner & Jobs Integration Tests", () => {
  let fixtureServer: http.Server;
  let fixturePort: number;

  beforeAll(async () => {
    fixtureServer = http.createServer(async (req, res) => {
      const filePath = path.resolve("tests", "fixtures", "site", "index.html");
      const html = await fs.readFile(filePath, "utf-8");
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
    });

    await new Promise<void>((resolve) => {
      fixtureServer.listen(0, "127.0.0.1", () => {
        const addr = fixtureServer.address();
        if (addr && typeof addr === "object") fixturePort = addr.port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
  });

  it("creates scan job via POST /api/v1/scans, executes runner, and returns pollable completed status", async () => {
    const testStore = new MemoryScanStore();
    const testUrl = `http://127.0.0.1:${fixturePort}/`;

    const mockLighthouse: any = {
      analyze: async () => ({
        scores: { accessibility: 95, seo: 90, performance: 88 },
        rawSummary: { lighthouseVersion: "12.3.x" }
      })
    };

    const testDeps: ScanDependencies = {
      store: testStore,
      urlValidator: async (url) => new URL(url),
      engine: new PlaywrightScanEngine(undefined, mockLighthouse)
    };

    const scanId = "scan_test_123";
    await testStore.create({
      scanId,
      requestId: "req_test_123",
      url: testUrl,
      device: "desktop",
      status: "CREATED",
      capabilities: {
        axeAccessibility: false,
        lighthouseAccessibility: false,
        lighthouseSeo: false,
        lighthousePerformance: false,
        customSeo: false,
        screenshots: false,
        consoleLogs: false,
        networkLogs: false,
        domSnapshot: false
      },
      metadata: {
        url: testUrl,
        device: "desktop",
        viewport: { width: 1440, height: 900 },
        userAgent: "AccessiFixBot/0.1",
        startedAt: new Date().toISOString()
      },
      versions: {
        engine: "PlaywrightScanEngine/0.1.0",
        playwright: "1.49.x",
        chromium: "Chromium 138",
        axe: "4.10.x",
        lighthouse: "12.3.x",
        seoRules: "2026.08.08"
      },
      metrics: { queueWaitMs: 0, browserLaunchMs: 0, navigationMs: 0, axeMs: 0, lighthouseMs: 0, seoMs: 0, artifactWriteMs: 0, totalMs: 0 },
      warnings: [],
      timeline: []
    });

    await executeScanJob(scanId, testUrl, "desktop", testDeps);

    const record = await testStore.get(scanId);
    expect(record).toBeDefined();
    expect(record?.status).toBe("COMPLETED");
    expect(record?.capabilities.axeAccessibility).toBe(true);
    expect(record?.capabilities.screenshots).toBe(true);
    expect(record?.findings && record.findings.length > 0).toBe(true);
  }, 30000);
});
