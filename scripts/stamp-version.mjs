#!/usr/bin/env node
/**
 * Stamps package.json's version into every host manifest so they can never
 * drift (the context7 repo has four different committed versions; the
 * chrome-devtools-mcp release-please pattern is the discipline to copy).
 * Runs as part of `npm run build`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const version = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;

const targets = [
  ["server.json", (data) => { data.version = version; for (const p of data.packages ?? []) p.version = version; }],
  ["plugin.json", (data) => { data.version = version; }],
  ["gemini-extension.json", (data) => { data.version = version; }],
  [".cursor-plugin/plugin.json", (data) => { data.version = version; }],
  [".codex-plugin/plugin.json", (data) => { data.version = version; }],
  [".claude-plugin/plugin.json", (data) => { data.version = version; }],
];

for (const [file, apply] of targets) {
  const target = path.join(root, file);
  const data = JSON.parse(readFileSync(target, "utf8"));
  apply(data);
  writeFileSync(target, JSON.stringify(data, null, 2) + "\n");
}
console.log(`Stamped version ${version} into ${targets.length} manifests`);
