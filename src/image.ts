import { pathToFileURL } from "node:url";

/**
 * Rasterizes widgets to PNG for hosts that can't render the MCP Apps iframe.
 *
 * Reuses the exact same self-contained dist/widget.html renderer via its
 * standalone-preview mode (payload in the location hash), screenshotted in
 * headless Chromium. Playwright is an optional dependency: when it (or its
 * browser) is missing, callers degrade gracefully to text-only results.
 */

interface ImageOptions {
  theme?: "light" | "dark";
  scale?: number;
}

type Browser = {
  newPage(options?: Record<string, unknown>): Promise<Page>;
  close(): Promise<void>;
};
type Page = {
  goto(url: string, options?: Record<string, unknown>): Promise<unknown>;
  waitForSelector(selector: string, options?: Record<string, unknown>): Promise<unknown>;
  evaluate(fn: string | ((arg: never) => unknown)): Promise<unknown>;
  screenshot(options?: Record<string, unknown>): Promise<Buffer>;
  emulateMedia(options: Record<string, unknown>): Promise<void>;
  close(): Promise<void>;
};

let browserPromise: Promise<Browser> | null = null;
let unavailableReason: string | null = null;

/**
 * Playwright is loaded dynamically so the bundled server has no hard
 * dependency on it. Candidates, in order: normal resolution (repo checkout /
 * npm install), then the plugin data dir (`$CLAUDE_PLUGIN_DATA` survives
 * plugin updates, unlike the plugin cache copy itself).
 */
async function importPlaywright(): Promise<{ chromium: { launch(o: object): Promise<unknown> } }> {
  const candidates = ["playwright"];
  if (process.env.CLAUDE_PLUGIN_DATA) {
    candidates.push(
      pathToFileURL(`${process.env.CLAUDE_PLUGIN_DATA}/node_modules/playwright/index.mjs`).href,
    );
  }
  let lastError: unknown;
  for (const specifier of candidates) {
    try {
      return (await import(specifier)) as { chromium: { launch(o: object): Promise<unknown> } };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = (async () => {
      const playwright = await importPlaywright();
      return (await playwright.chromium.launch({ headless: true })) as unknown as Browser;
    })();
    browserPromise.catch(() => {
      browserPromise = null;
    });
  }
  return browserPromise;
}

export function imageRenderingUnavailableReason(): string | null {
  return unavailableReason;
}

/**
 * Renders the widget payload to a PNG. Returns null (and records the reason)
 * when headless rendering is unavailable, so tool results can fall back to
 * text without failing the call.
 */
export async function renderWidgetPNG(
  payload: { name: string; widget: unknown },
  options: ImageOptions = {},
): Promise<{ data: string; mimeType: "image/png" } | null> {
  const theme = options.theme ?? (process.env.WIDGET_STUDIO_IMAGE_THEME === "dark" ? "dark" : "light");
  const scale = options.scale ?? 2;

  try {
    const browser = await getBrowser();
    const htmlURL = pathToFileURL(new URL("./widget.html", import.meta.url).pathname).href;
    const hash = encodeURIComponent(Buffer.from(JSON.stringify(payload)).toString("base64"));

    const page = await browser.newPage({
      viewport: { width: 720, height: 900 },
      deviceScaleFactor: scale,
      colorScheme: theme,
    });
    try {
      await page.goto(`${htmlURL}#${hash}`, { waitUntil: "domcontentloaded" });
      await page.evaluate(
        `document.documentElement.dataset.theme = ${JSON.stringify(theme)};` +
          `document.body.style.background = ${JSON.stringify(theme === "dark" ? "#111318" : "#f3f4f6")};` +
          `document.getElementById("widget-root").style.padding = "16px";`,
      );
      await page.waitForSelector("#widget-root > :not(.wk-error)", { timeout: 5000 });
      // Give images/fonts a beat to settle before capture.
      await page.evaluate(
        "new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 120)))",
      );
      // Clip to the widget itself, not the full-width container — cards stop at
      // their ChatKit max-width, so the container's right side is dead space.
      const pad = 16;
      const box = (await page.evaluate(
        `(() => {
          const el = document.querySelector("#widget-root > :not(.wk-error)") ?? document.getElementById("widget-root");
          const rect = el.getBoundingClientRect();
          return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
        })()`,
      )) as { x: number; y: number; width: number; height: number };
      const png = await page.screenshot({
        type: "png",
        clip: {
          x: Math.max(0, box.x - pad),
          y: Math.max(0, box.y - pad),
          width: box.width + pad * 2,
          height: box.height + pad * 2,
        },
      });
      unavailableReason = null;
      return { data: png.toString("base64"), mimeType: "image/png" };
    } finally {
      await page.close();
    }
  } catch (error) {
    const installDir = process.env.CLAUDE_PLUGIN_DATA ?? "the project directory";
    unavailableReason =
      `Widget image rendering unavailable (${String(error instanceof Error ? error.message.split("\n")[0] : error)}). ` +
      `Install the optional dependency in ${installDir} with: npm install playwright && npx playwright install chromium`;
    return null;
  }
}

export async function closeImageRenderer(): Promise<void> {
  if (browserPromise) {
    const browser = await browserPromise.catch(() => null);
    browserPromise = null;
    await browser?.close().catch(() => {});
  }
}
