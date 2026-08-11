import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { launchBrowser, createBrowserContext, navigateAndStabilize } from "../src/services/browser.service.js";
import { AxeAnalyzer } from "../src/analyzers/axe.analyzer.js";

describe("axe-core Analyzer Unit Tests", () => {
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

  it("detects accessibility violations (missing alt, button-name) on local HTML fixture", async () => {
    const browser = await launchBrowser();
    const context = await createBrowserContext(browser, "desktop");
    const page = await context.newPage();

    await navigateAndStabilize(page, `http://127.0.0.1:${fixturePort}/`);

    const analyzer = new AxeAnalyzer();
    const axeResult = await analyzer.analyze(page);

    expect(axeResult.violations.length).toBeGreaterThan(0);

    const ruleIds = axeResult.violations.map((v) => v.id);
    expect(ruleIds).toContain("image-alt");
    expect(ruleIds).toContain("button-name");

    await context.close();
  }, 30000);
});
