#!/usr/bin/env node
/**
 * Bundles the server and the script-facing library modules into
 * self-contained ESM files under dist/. This is what makes a plugin-cache
 * install work with no `npm install`: plugins are copied without
 * node_modules, so dist/ must carry every runtime dependency. Nothing stays
 * external: the .ttf/.wasm binary loaders embed the Inter fonts and the resvg
 * rasterizer, so the satori-based PNG renderer ships inside dist/ too.
 */
import { build } from "esbuild";
import { chmodSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

await build({
  entryPoints: [
    path.join(root, "src/index.ts"),
    path.join(root, "src/template.ts"),
    path.join(root, "src/widget-studio.ts"),
    path.join(root, "src/image.ts"),
    path.join(root, "src/widget-file.ts"),
  ],
  outdir: path.join(root, "dist"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  loader: { ".ttf": "binary", ".wasm": "binary" },
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module";const require = __createRequire(import.meta.url);',
  },
  legalComments: "none",
});

chmodSync(path.join(root, "dist", "index.js"), 0o755);
console.log("dist/index.js (+ template, widget-studio, image) bundled self-contained");
