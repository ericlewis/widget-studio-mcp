#!/usr/bin/env node
/**
 * Convert a saved generation JSON (from `widget-generate --out file.json`)
 * into a .widget file — the Widget Studio editor's import/export format.
 *
 * Usage: node scripts/export-widget.mjs --in result.json [--out name.widget]
 * ("-" or omitted --in reads stdin; --out defaults to <widget-name>.widget)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function arg(flag, fallback) {
  const index = process.argv.indexOf(flag);
  return index !== -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const inPath = arg("--in", "-");
const raw = inPath === "-" ? readFileSync(0, "utf8") : readFileSync(inPath, "utf8");
const saved = JSON.parse(raw);

for (const field of ["name", "widget", "widgetJSX", "template"]) {
  if (saved[field] === undefined) {
    console.error(
      `Missing "${field}" — the input must be the JSON written by widget-generate --out ` +
        "(a bare widget tree is not enough: .widget files need the JSX view and template).",
    );
    process.exit(1);
  }
}

const { buildWidgetFile, widgetFileName } = await import(path.join(root, "dist", "widget-file.js"));
const file = buildWidgetFile({
  name: saved.name,
  widgetJSX: saved.widgetJSX,
  templateJSON: saved.template,
  state: saved.state ?? {},
  schemaSource: saved.schema ?? "",
  widget: saved.widget,
});
const outPath = arg("--out", widgetFileName(saved.name));
writeFileSync(outPath, JSON.stringify(file, null, 2));
console.log(`Wrote ${outPath}`);
