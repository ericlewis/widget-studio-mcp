#!/usr/bin/env node
/**
 * End-to-end smoke test: drives dist/index.js over stdio JSON-RPC.
 * Verifies initialize, tool metadata (MCP Apps + legacy OpenAI keys),
 * the ui:// resource, display_widget, and (unless SKIP_GENERATE=1) a
 * real generate_widget call against the Widget Studio API.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const child = spawn(process.execPath, [path.join(root, "dist/index.js")], {
  stdio: ["pipe", "pipe", "inherit"],
});

let nextId = 1;
const pending = new Map();
let buffer = "";
child.stdout.on("data", (chunk) => {
  buffer += chunk.toString();
  let newline;
  while ((newline = buffer.indexOf("\n")) !== -1) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.id !== undefined && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    }
  }
});

function request(method, params, timeoutMs = 120000) {
  const id = nextId++;
  const promise = new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}`));
      }
    }, timeoutMs);
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  return promise;
}

function notify(method, params) {
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}

let failures = 0;
function check(label, condition, detail = "") {
  if (condition) console.log(`  ok: ${label}`);
  else {
    failures += 1;
    console.error(`  FAIL: ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

try {
  console.log("initialize");
  const init = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {
      extensions: { "io.modelcontextprotocol/ui": { mimeTypes: ["text/html;profile=mcp-app"] } },
    },
    clientInfo: { name: "smoke-test", version: "0.0.0" },
  });
  notify("notifications/initialized", {});
  check("server name", init.serverInfo?.name === "widget-studio");

  console.log("tools/list");
  const tools = await request("tools/list", {});
  const generate = tools.tools.find((tool) => tool.name === "generate_widget");
  const display = tools.tools.find((tool) => tool.name === "display_widget");
  check("generate_widget present", Boolean(generate));
  check("display_widget present", Boolean(display));
  for (const [name, tool] of [["generate_widget", generate], ["display_widget", display]]) {
    check(`${name} _meta.ui.resourceUri`, tool?._meta?.ui?.resourceUri === "ui://widget-studio/widget.html");
    check(`${name} legacy ui/resourceUri`, tool?._meta?.["ui/resourceUri"] === "ui://widget-studio/widget.html");
    check(`${name} openai/outputTemplate`, tool?._meta?.["openai/outputTemplate"] === "ui://widget-studio/widget.html");
  }

  console.log("resources/read");
  const resource = await request("resources/read", { uri: "ui://widget-studio/widget.html" });
  const content = resource.contents?.[0];
  check("resource mimeType", content?.mimeType === "text/html;profile=mcp-app", content?.mimeType);
  check("resource is html", typeof content?.text === "string" && content.text.startsWith("<!DOCTYPE html>"));
  check("resource has renderer", content?.text?.includes("widget-root"));

  console.log("tools/call display_widget");
  const widgetJSON = JSON.stringify({
    type: "Card",
    size: "sm",
    children: [
      { type: "Title", value: "Hello", size: "lg" },
      { type: "Text", value: "From the smoke test", color: "secondary" },
      { type: "Badge", label: "ok", color: "success" },
    ],
  });
  const displayed = await request("tools/call", {
    name: "display_widget",
    arguments: { widget: widgetJSON, name: "Smoke Card" },
  });
  check("display returns structuredContent.widget", displayed.structuredContent?.widget?.type === "Card");
  check("display text summary", displayed.content?.[0]?.text?.includes("Smoke Card"));

  const invalid = await request("tools/call", {
    name: "display_widget",
    arguments: { widget: "{not json" },
  });
  check("invalid JSON flagged isError", invalid.isError === true);

  if (process.env.SKIP_GENERATE !== "1") {
    console.log("tools/call generate_widget (calls the real API, ~20-60s)");
    const generated = await request("tools/call", {
      name: "generate_widget",
      arguments: { prompt: "A compact music player card for the song Bohemian Rhapsody by Queen, showing album art placeholder, play button, and a progress bar near the 2 minute mark of 5:55" },
    });
    const structured = generated.structuredContent;
    check("generated widget root", ["Card", "ListView", "Basic"].includes(structured?.widget?.type), JSON.stringify(structured)?.slice(0, 200));
    check("generated name", typeof structured?.name === "string" && structured.name.length > 0);
    check("generated state", structured?.state && typeof structured.state === "object");
    check("generated summary text", generated.content?.[0]?.text?.includes("Generated widget"));
    console.log(`  widget name: ${structured?.name}`);
    console.log(`  widget JSON: ${JSON.stringify(structured?.widget)?.slice(0, 400)}...`);
  }
} catch (error) {
  failures += 1;
  console.error("FATAL:", error.message);
} finally {
  child.kill();
}

console.log(failures === 0 ? "\nAll smoke checks passed." : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
