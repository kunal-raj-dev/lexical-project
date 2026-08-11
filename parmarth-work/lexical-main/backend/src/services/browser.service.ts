import { chromium, Browser, BrowserContext, Page } from "playwright";
import { logger } from "../utils/logger.js";

let browserPromise: Promise<Browser> | undefined = undefined;

export async function launchBrowser(): Promise<Browser> {
  if (browserPromise) {
    try {
      const browser = await browserPromise;
      if (browser.isConnected()) {
        return browser;
      }
      logger.warn("Playwright Chromium browser instance disconnected. Relaunching new instance.");
    } catch {
      logger.warn("Playwright Chromium browser promise rejected. Relaunching new instance.");
    }
  }

  logger.info("Initializing Playwright Chromium browser instance");
  browserPromise = chromium.launch({
    headless: true
  });
  return browserPromise;
}

export async function createBrowserContext(
  browser: Browser,
  device: "desktop" | "mobile"
): Promise<BrowserContext> {
  const isMobile = device === "mobile";
  const viewport = isMobile
    ? { width: 390, height: 844 }
    : { width: 1440, height: 900 };

  return browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile,
    hasTouch: isMobile,
    javaScriptEnabled: true,
    serviceWorkers: "block",
    ignoreHTTPSErrors: false,
    userAgent: `AccessiFixBot/0.1 (${isMobile ? "Mobile" : "Desktop"})`
  });
}

export async function navigateAndStabilize(
  page: Page,
  url: string,
  timeoutMs = 30000
): Promise<{ statusCode: number; finalUrl: string; networkIdleAchieved: boolean }> {
  let statusCode = 200;

  const response = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: timeoutMs
  });

  if (response) {
    statusCode = response.status();
  }

  let networkIdleAchieved = true;
  try {
    await page.waitForLoadState("networkidle", { timeout: 15000 });
  } catch {
    networkIdleAchieved = false;
  }

  // 1.5 second DOM stabilization buffer
  await new Promise((resolve) => setTimeout(resolve, 1500));

  return {
    statusCode,
    finalUrl: page.url(),
    networkIdleAchieved
  };
}

process.on("SIGTERM", async () => {
  if (browserPromise) {
    logger.info("SIGTERM received: Closing Playwright browser instance");
    const browser = await browserPromise;
    await browser.close().catch(() => undefined);
    browserPromise = undefined;
  }
});
