import { existsSync } from "node:fs";
import puppeteer, { type Browser, type HTTPRequest } from "puppeteer-core";
import { LIMITS, type ScreenshotOptions } from "./options";
import { assertPublicUrl, isPublicHost } from "./url-guard";

const NAVIGATION_TIMEOUT_MS = 30_000;

const LOCAL_CHROME_PATHS: Record<string, string[]> = {
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ],
  win32: [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ],
  linux: [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ],
};

function isServerless() {
  return Boolean(
    process.env.VERCEL ??
    process.env.AWS_LAMBDA_FUNCTION_NAME ??
    process.env.NETLIFY,
  );
}

/**
 * Chrome resolution order:
 * 1. CHROME_EXECUTABLE_PATH env variable
 * 2. Serverless (Vercel / Lambda): bundled @sparticuz/chromium
 * 3. A locally installed Chrome / Chromium / Edge
 * 4. @sparticuz/chromium as a last resort on Linux
 */
async function launchBrowser(): Promise<Browser> {
  const envPath = process.env.CHROME_EXECUTABLE_PATH;
  const localPath = (LOCAL_CHROME_PATHS[process.platform] ?? []).find((p) =>
    existsSync(p),
  );

  if (envPath || (!isServerless() && localPath)) {
    return puppeteer.launch({
      executablePath: envPath ?? localPath,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
    });
  }

  if (process.platform !== "linux") {
    throw new Error(
      "No Chrome installation found. Install Google Chrome or set CHROME_EXECUTABLE_PATH.",
    );
  }

  const { default: chromium } = await import("@sparticuz/chromium");
  chromium.setGraphicsMode = false;
  return puppeteer.launch({
    // CHROMIUM_PACK_URL can point at a chromium-v*-pack.x64.tar from the
    // @sparticuz/chromium GitHub releases as a fallback if the bundled
    // binary is not available in the deployment.
    executablePath: await chromium.executablePath(
      process.env.CHROMIUM_PACK_URL,
    ),
    headless: "shell",
    args: [...chromium.args, "--hide-scrollbars"],
  });
}

// Reuse one browser across requests while the server / function is warm.
let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const browser = await browserPromise.catch(() => null);
    if (browser?.connected) return browser;
  }
  browserPromise = launchBrowser();
  const browser = await browserPromise;
  browser.once("disconnected", () => {
    browserPromise = null;
  });
  return browser;
}

async function filterRequest(request: HTTPRequest) {
  if (request.isInterceptResolutionHandled()) return;
  try {
    const { protocol, hostname } = new URL(request.url());
    const allowed =
      protocol === "data:" ||
      protocol === "blob:" ||
      ((protocol === "http:" || protocol === "https:") &&
        (await isPublicHost(hostname)));
    if (allowed) await request.continue();
    else await request.abort("blockedbyclient");
  } catch {
    // Request was already handled or the page closed
  }
}

export type ScreenshotResult = {
  image: Uint8Array;
  width: number;
  height: number;
};

export async function captureScreenshot(
  options: ScreenshotOptions,
): Promise<ScreenshotResult> {
  await assertPublicUrl(options.url);

  const browser = await getBrowser();
  // Fresh, isolated context per request: no shared cookies / storage.
  const context = await browser.createBrowserContext();

  try {
    const page = await context.newPage();
    page.setDefaultTimeout(NAVIGATION_TIMEOUT_MS);

    await page.setViewport({
      width: options.width,
      height: options.height,
      deviceScaleFactor: options.scale,
      isMobile: options.isMobile,
      hasTouch: options.hasTouch,
    });
    if (options.userAgent) await page.setUserAgent(options.userAgent);
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: options.colorScheme },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);

    // Check every request (including redirects and subresources) so the
    // page cannot be used to reach private network addresses.
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      void filterRequest(request);
    });

    const response = await page.goto(options.url, {
      waitUntil: "networkidle2",
      timeout: NAVIGATION_TIMEOUT_MS,
    });
    if (!response) {
      throw new Error("The page did not return a response");
    }

    // Make lazy-loaded images appear in full page captures
    if (options.fullPage) {
      await page.evaluate(async () => {
        const step = window.innerHeight;
        const max = Math.min(document.body.scrollHeight, 30_000);
        for (let y = 0; y < max; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 100));
        }
        window.scrollTo(0, 0);
      });
    }

    await page.evaluate(() => document.fonts?.ready);
    if (options.delayMs > 0) {
      await new Promise((r) => setTimeout(r, options.delayMs));
    }

    let captureHeight = options.height;
    if (options.fullPage) {
      const pageHeight = await page.evaluate(() =>
        Math.max(
          document.body?.scrollHeight ?? 0,
          document.documentElement.scrollHeight,
        ),
      );
      const maxCssHeight = Math.floor(LIMITS.maxCapturePixels / options.scale);
      captureHeight = Math.max(
        options.height,
        Math.min(pageHeight, maxCssHeight),
      );
    }

    const image = await page.screenshot({
      type: options.format,
      quality: options.format === "png" ? undefined : options.quality,
      captureBeyondViewport: options.fullPage,
      clip: {
        x: 0,
        y: 0,
        width: options.width,
        height: captureHeight,
      },
    });

    return {
      image,
      width: Math.round(options.width * options.scale),
      height: Math.round(captureHeight * options.scale),
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}
