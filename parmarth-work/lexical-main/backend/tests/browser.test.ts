import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createBrowserContext, launchBrowser, navigateAndStabilize } from "../src/services/browser.service.js";

describe("Browser Service & Playwright Automation Tests", () => {
  let fixtureServer: http.Server;
  let fixturePort: number;

  beforeAll(async () => {
    fixtureServer = http.createServer(async (req, res) => {
      if (req.url === "/" || req.url === "/index.html") {
        const filePath = path.resolve("tests", "fixtures", "site", "index.html");
        const html = await fs.readFile(filePath, "utf-8");
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }
      if (req.url === "/styles.css") {
        const cssPath = path.resolve("tests", "fixtures", "site", "styles.css");
        const css = await fs.readFile(cssPath, "utf-8");
        res.writeHead(200, { "content-type": "text/css" });
        res.end(css);
        return;
      }
      res.writeHead(404);
      res.end("Not Found");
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

  it("launches headless browser, creates context, navigates to fixture, and cleans up", async () => {
    const browser = await launchBrowser();
    const context = await createBrowserContext(browser, "desktop");
    const page = await context.newPage();

    const url = `http://127.0.0.1:${fixturePort}/`;
    const nav = await navigateAndStabilize(page, url);

    expect(nav.statusCode).toBe(200);
    expect(await page.title()).toBe("AccessiFix Local Test Fixture Website");

    await context.close();
  }, 30000);
});
