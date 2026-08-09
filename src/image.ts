import satori from "satori";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import interRegular from "../assets/fonts/Inter-Regular.ttf";
import interMedium from "../assets/fonts/Inter-Medium.ttf";
import interSemiBold from "../assets/fonts/Inter-SemiBold.ttf";
import interBold from "../assets/fonts/Inter-Bold.ttf";
import interItalic from "../assets/fonts/Inter-Italic.ttf";
import { widgetToSatoriTree } from "./satori-render.js";
import type { WidgetNode } from "./template.js";

/**
 * Browserless PNG rendering: satori (pure JS/WASM flexbox layout → SVG) +
 * resvg (WASM SVG rasterizer), with Inter embedded. No playwright, puppeteer,
 * or system browser — everything is bundled into dist/, so PNG fallback works
 * on a fresh install with zero dependencies.
 */

interface ImageOptions {
  theme?: "light" | "dark";
  scale?: number;
}

let wasmReady: Promise<void> | null = null;
let unavailableReason: string | null = null;

function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = Promise.resolve(initWasm(resvgWasm)).catch((error) => {
      if (String(error).includes("Already initialized")) return;
      wasmReady = null;
      throw error;
    });
  }
  return wasmReady;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

const FONTS = [
  { name: "Inter", weight: 400 as const, style: "normal" as const, data: toArrayBuffer(interRegular) },
  { name: "Inter", weight: 500 as const, style: "normal" as const, data: toArrayBuffer(interMedium) },
  { name: "Inter", weight: 600 as const, style: "normal" as const, data: toArrayBuffer(interSemiBold) },
  { name: "Inter", weight: 700 as const, style: "normal" as const, data: toArrayBuffer(interBold) },
  { name: "Inter", weight: 400 as const, style: "italic" as const, data: toArrayBuffer(interItalic) },
];

export function imageRenderingUnavailableReason(): string | null {
  return unavailableReason;
}

export async function renderWidgetPNG(
  payload: { name: string; widget: unknown },
  options: ImageOptions = {},
): Promise<{ data: string; mimeType: "image/png" } | null> {
  const theme = options.theme ?? (process.env.WIDGET_STUDIO_IMAGE_THEME === "dark" ? "dark" : "light");
  const scale = options.scale ?? 2;

  try {
    await ensureWasm();
    const { tree, width } = widgetToSatoriTree(payload.widget as WidgetNode, theme);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const svg = await satori(tree as any, { width, fonts: FONTS });
    const png = new Resvg(svg, {
      fitTo: { mode: "zoom", value: scale },
      // The chart SVGs are nested as <image> elements; resvg rasterizes their
      // <text> itself and has no system fonts in WASM — feed it Inter.
      font: {
        fontBuffers: [interRegular, interMedium, interSemiBold, interBold],
        defaultFontFamily: "Inter",
        loadSystemFonts: false,
      },
    }).render().asPng();
    unavailableReason = null;
    return { data: Buffer.from(png).toString("base64"), mimeType: "image/png" };
  } catch (error) {
    unavailableReason = `Widget image rendering failed: ${String(error instanceof Error ? error.message.split("\n")[0] : error)}`;
    return null;
  }
}

/** Kept for API compatibility with the old browser-based renderer. */
export async function closeImageRenderer(): Promise<void> {}
