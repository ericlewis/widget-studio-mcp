#!/usr/bin/env node
/**
 * Deterministic eval layer: renders every golden widget fixture to PNG via
 * scripts/render-widget.mjs and sanity-checks the output, then runs the MCP
 * protocol smoke test (offline portion). LLM-authoring evals live in
 * skills/make/evals/evals.json (skill-creator format) and are run
 * separately (e.g. via the skill-creator plugin).
 */
import { execFileSync } from "node:child_process";
import { readdirSync, statSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const goldenDir = path.join(root, "evals", "golden");
const outDir = path.join(root, "evals", ".out");
mkdirSync(outDir, { recursive: true });

let failures = 0;
const goldens = readdirSync(goldenDir).filter((f) => f.endsWith(".json"));
console.log(`Rendering ${goldens.length} golden fixtures...`);

for (const file of goldens) {
  const outPath = path.join(outDir, file.replace(/\.json$/, ".png"));
  try {
    execFileSync(process.execPath, [
      path.join(root, "scripts", "render-widget.mjs"),
      "--in", path.join(goldenDir, file),
      "--out", outPath,
    ], { stdio: ["ignore", "ignore", "inherit"] });
    const size = statSync(outPath).size;
    if (size < 5000) {
      failures += 1;
      console.error(`  FAIL ${file}: PNG suspiciously small (${size} bytes)`);
    } else {
      console.log(`  ok ${file} (${(size / 1024).toFixed(1)} KB)`);
    }
  } catch (error) {
    failures += 1;
    console.error(`  FAIL ${file}: ${error.message}`);
  }
}

console.log("Running MCP protocol smoke test (offline)...");
try {
  execFileSync(process.execPath, [path.join(root, "test", "smoke.mjs")], {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, SKIP_GENERATE: "1" },
  });
} catch {
  failures += 1;
}

console.log(failures === 0 ? "\nAll evals passed." : `\n${failures} eval(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
