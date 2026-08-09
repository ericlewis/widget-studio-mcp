#!/usr/bin/env node
/**
 * Bundles the iframe app (src/web) into a single self-contained HTML file at
 * dist/widget.html. The HTML must be fully inline: MCP Apps hosts apply a
 * default CSP with no external network access.
 */
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const result = await build({
  entryPoints: [path.join(root, "src/web/app.ts")],
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  write: false,
  legalComments: "none",
});

const script = result.outputFiles[0].text;
const styles = readFileSync(path.join(root, "src/web/styles.css"), "utf8");
const template = readFileSync(path.join(root, "src/web/index.html"), "utf8");

const html = template
  .replace("/*__STYLES__*/", () => styles)
  .replace("/*__SCRIPT__*/", () => script.replaceAll("</script>", "<\\/script>"));

mkdirSync(path.join(root, "dist"), { recursive: true });
writeFileSync(path.join(root, "dist", "widget.html"), html);
console.log(`dist/widget.html: ${(html.length / 1024).toFixed(1)} KB`);
