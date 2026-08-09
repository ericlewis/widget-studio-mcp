#!/usr/bin/env node
/**
 * Render a ChatKit widget JSON tree to a PNG (and optionally a standalone
 * HTML preview) without any MCP host. Agent-friendly CLI.
 *
 * Usage:
 *   node scripts/render-widget.mjs --in widget.json --out widget.png
 *   echo '{"type":"Card",...}' | node scripts/render-widget.mjs --out widget.png
 *   node scripts/render-widget.mjs --in widget.json --html preview.html
 *
 * Options:
 *   --in <file>     Widget JSON file ("-" or omitted = stdin). Accepts either a
 *                   bare widget tree or {"name": "...", "widget": {...}}.
 *   --out <file>    PNG output path (default: widget.png; skipped when only
 *                   --html is given). --png is accepted as an alias.
 *   --html <file>   Also write a standalone self-contained HTML preview.
 *   --theme <mode>  light (default) or dark.
 *   --name <name>   Widget display name.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function arg(flag, fallback) {
  const index = process.argv.indexOf(flag);
  return index !== -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const ALLOWED_FLAGS = new Set(["--in", "--out", "--png", "--html", "--theme", "--name"]);
for (let index = 2; index < process.argv.length; index += 1) {
  const token = process.argv[index];
  if (token.startsWith("--")) {
    if (!ALLOWED_FLAGS.has(token)) {
      console.error(`Unknown flag ${token}. Allowed: ${[...ALLOWED_FLAGS].join(", ")}`);
      process.exit(1);
    }
    index += 1; // skip the flag's value
  }
}

const inPath = arg("--in", "-");
// --png is an alias for --out, matching generate-widget.mjs's flag name.
const outPath = arg("--out", arg("--png", arg("--html") ? null : "widget.png"));
const htmlPath = arg("--html", null);
const theme = arg("--theme", "light") === "dark" ? "dark" : "light";

const rawInput =
  inPath === "-" ? readFileSync(0, "utf8") : readFileSync(inPath, "utf8");
let parsed;
try {
  parsed = JSON.parse(rawInput);
} catch (error) {
  console.error(`Input is not valid JSON: ${error.message}`);
  process.exit(1);
}
const widget = parsed.widget && typeof parsed.widget === "object" ? parsed.widget : parsed;
const name = arg("--name", parsed.name ?? "Widget");
if (!widget || typeof widget.type !== "string") {
  console.error('Invalid widget: root must be an object with "type" of Card, ListView, or Basic.');
  process.exit(1);
}
if (!["Card", "ListView", "Basic"].includes(widget.type)) {
  console.error(`Warning: unusual root type "${widget.type}" (expected Card, ListView, or Basic).`);
}

const payload = { name, widget };

if (htmlPath) {
  const template = readFileSync(path.join(root, "dist", "widget.html"), "utf8");
  const hash = Buffer.from(JSON.stringify(payload)).toString("base64");
  const bootstrapped = template.replace(
    "<body>",
    `<body><script>if (!location.hash) location.hash = ${JSON.stringify(hash)};</script>`,
  );
  writeFileSync(htmlPath, bootstrapped);
  console.log(`Wrote ${htmlPath}`);
}

if (outPath) {
  process.env.WIDGET_STUDIO_IMAGE_THEME = theme;
  const { renderWidgetPNG, closeImageRenderer, imageRenderingUnavailableReason } = await import(
    path.join(root, "dist", "image.js")
  );
  const image = await renderWidgetPNG(payload, { theme });
  await closeImageRenderer();
  if (!image) {
    console.error(imageRenderingUnavailableReason() ?? "Image rendering failed.");
    process.exit(1);
  }
  writeFileSync(outPath, Buffer.from(image.data, "base64"));
  console.log(`Wrote ${outPath}`);
}
