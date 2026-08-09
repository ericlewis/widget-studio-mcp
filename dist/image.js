import { createRequire as __createRequire } from "node:module";const require = __createRequire(import.meta.url);

// src/image.ts
import { pathToFileURL } from "node:url";
var browserPromise = null;
var unavailableReason = null;
async function importPlaywright() {
  const candidates = ["playwright"];
  if (process.env.CLAUDE_PLUGIN_DATA) {
    candidates.push(
      pathToFileURL(`${process.env.CLAUDE_PLUGIN_DATA}/node_modules/playwright/index.mjs`).href
    );
  }
  let lastError;
  for (const specifier of candidates) {
    try {
      return await import(specifier);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
async function getBrowser() {
  if (!browserPromise) {
    browserPromise = (async () => {
      const playwright = await importPlaywright();
      return await playwright.chromium.launch({ headless: true });
    })();
    browserPromise.catch(() => {
      browserPromise = null;
    });
  }
  return browserPromise;
}
function imageRenderingUnavailableReason() {
  return unavailableReason;
}
async function renderWidgetPNG(payload, options = {}) {
  const theme = options.theme ?? (process.env.WIDGET_STUDIO_IMAGE_THEME === "dark" ? "dark" : "light");
  const scale = options.scale ?? 2;
  try {
    const browser = await getBrowser();
    const htmlURL = pathToFileURL(new URL("./widget.html", import.meta.url).pathname).href;
    const hash = encodeURIComponent(Buffer.from(JSON.stringify(payload)).toString("base64"));
    const page = await browser.newPage({
      viewport: { width: 720, height: 900 },
      deviceScaleFactor: scale,
      colorScheme: theme
    });
    try {
      await page.goto(`${htmlURL}#${hash}`, { waitUntil: "domcontentloaded" });
      await page.evaluate(
        `document.documentElement.dataset.theme = ${JSON.stringify(theme)};document.body.style.background = ${JSON.stringify(theme === "dark" ? "#111318" : "#f3f4f6")};document.getElementById("widget-root").style.padding = "16px";`
      );
      await page.waitForSelector("#widget-root > :not(.wk-error)", { timeout: 5e3 });
      await page.evaluate(
        "new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 120)))"
      );
      const pad = 16;
      const box = await page.evaluate(
        `(() => {
          const el = document.querySelector("#widget-root > :not(.wk-error)") ?? document.getElementById("widget-root");
          const rect = el.getBoundingClientRect();
          return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
        })()`
      );
      const png = await page.screenshot({
        type: "png",
        clip: {
          x: Math.max(0, box.x - pad),
          y: Math.max(0, box.y - pad),
          width: box.width + pad * 2,
          height: box.height + pad * 2
        }
      });
      unavailableReason = null;
      return { data: png.toString("base64"), mimeType: "image/png" };
    } finally {
      await page.close();
    }
  } catch (error) {
    const installDir = process.env.CLAUDE_PLUGIN_DATA ?? "the project directory";
    unavailableReason = `Widget image rendering unavailable (${String(error instanceof Error ? error.message.split("\n")[0] : error)}). Install the optional dependency in ${installDir} with: npm install playwright && npx playwright install chromium`;
    return null;
  }
}
async function closeImageRenderer() {
  if (browserPromise) {
    const browser = await browserPromise.catch(() => null);
    browserPromise = null;
    await browser?.close().catch(() => {
    });
  }
}
export {
  closeImageRenderer,
  imageRenderingUnavailableReason,
  renderWidgetPNG
};
