#!/usr/bin/env node
/**
 * Generate a ChatKit widget from a natural-language prompt via the hosted
 * Widget Studio API, and print the hydrated widget JSON. Agent-friendly CLI.
 *
 * Usage:
 *   node scripts/generate-widget.mjs --prompt "a weather card for Tokyo, 18°C rain"
 *   node scripts/generate-widget.mjs --prompt "..." --out result.json --png widget.png --widget-file card.widget
 *
 * Output (stdout or --out): {"name", "widget", "state", "widgetJSX", "template", "schema"}
 * Takes ~20-60 s (the API is LLM-backed).
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function arg(flag, fallback) {
  const index = process.argv.indexOf(flag);
  return index !== -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const prompt = arg("--prompt");
if (!prompt) {
  console.error('Usage: node scripts/generate-widget.mjs --prompt "<description>" [--out file.json] [--png file.png]');
  process.exit(1);
}

const { WidgetStudioClient } = await import(path.join(root, "dist", "widget-studio.js"));
const { renderTemplate } = await import(path.join(root, "dist", "template.js"));

console.error("Generating (20-60s)...");
const client = new WidgetStudioClient();
const generated = await client.generateWidget(prompt);
const widget = renderTemplate(generated.templateJSON, generated.state);

const result = {
  name: generated.name,
  widget,
  state: generated.state,
  widgetJSX: generated.widgetJSX,
  template: generated.templateJSON,
  schema: generated.schema,
};

const outPath = arg("--out");
const json = JSON.stringify(result, null, 2);
if (outPath) {
  writeFileSync(outPath, json);
  console.error(`Wrote ${outPath}`);
} else {
  console.log(json);
}

const widgetFilePath = arg("--widget-file");
if (widgetFilePath) {
  const { buildWidgetFile, widgetFileName } = await import(path.join(root, "dist", "widget-file.js"));
  const file = buildWidgetFile({
    name: generated.name,
    widgetJSX: generated.widgetJSX,
    templateJSON: generated.templateJSON,
    state: generated.state,
    schemaSource: generated.schema,
    widget,
  });
  const target = widgetFilePath === "auto" ? widgetFileName(generated.name) : widgetFilePath;
  writeFileSync(target, JSON.stringify(file, null, 2));
  console.error(`Wrote ${target}`);
}

const pngPath = arg("--png");
if (pngPath) {
  const { renderWidgetPNG, closeImageRenderer, imageRenderingUnavailableReason } = await import(
    path.join(root, "dist", "image.js")
  );
  const image = await renderWidgetPNG({ name: generated.name, widget });
  await closeImageRenderer();
  if (!image) {
    console.error(imageRenderingUnavailableReason() ?? "Image rendering failed.");
    process.exit(1);
  }
  writeFileSync(pngPath, Buffer.from(image.data, "base64"));
  console.error(`Wrote ${pngPath}`);
}
