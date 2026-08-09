/**
 * Iframe entry point for the Widget Studio MCP app.
 *
 * Primary bridge: MCP Apps (SEP-1865) via @modelcontextprotocol/ext-apps —
 * supported natively by Claude and ChatGPT. A legacy `window.openai`
 * (Apps SDK / skybridge) fallback covers older ChatGPT builds, and a
 * location-hash mode supports standalone previews in a plain browser tab.
 */

import { App, applyDocumentTheme, applyHostStyleVariables, applyHostFonts } from "@modelcontextprotocol/ext-apps";
import { renderWidget, type WidgetAction, type WidgetNode } from "./render.js";

interface WidgetPayload {
  name?: string;
  widget?: WidgetNode;
  [key: string]: unknown;
}

type SendFollowUp = (text: string) => void;

const mount = document.getElementById("widget-root")!;
let currentName = "widget";
let currentPayload: WidgetPayload | undefined;
let mcpApp: App | undefined;
let sendFollowUp: SendFollowUp | undefined;

function describeAction(action: WidgetAction, sourceLabel: string): string {
  const payload = action.payload && Object.keys(action.payload).length > 0
    ? ` with ${JSON.stringify(action.payload)}`
    : "";
  return `In the "${currentName}" widget, I activated "${sourceLabel}" (action: ${action.type}${payload}).`;
}

function dispatch(action: WidgetAction, sourceLabel: string): void {
  const text = describeAction(action, sourceLabel);
  if (sendFollowUp) {
    sendFollowUp(text);
  } else {
    console.info("[widget-studio] action (no host bridge):", text);
  }
}

function showPayload(payload: WidgetPayload | undefined): void {
  if (!payload || !payload.widget || typeof payload.widget !== "object") {
    mount.innerHTML = '<div class="wk-error">Waiting for widget data…</div>';
    return;
  }
  currentName = typeof payload.name === "string" && payload.name ? payload.name : "widget";
  currentPayload = payload;
  try {
    renderWidget(payload.widget, mount, dispatch);
    attachActionBar();
  } catch (error) {
    mount.innerHTML = `<div class="wk-error">Failed to render widget: ${String(error)}</div>`;
  }
}

// --- Action bar (copy / export) -------------------------------------------

function toast(message: string): void {
  const el = document.createElement("div");
  el.className = "wk-toast";
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("wk-toast-visible"), 10);
  setTimeout(() => {
    el.classList.remove("wk-toast-visible");
    setTimeout(() => el.remove(), 300);
  }, 1800);
}

function fileSlug(): string {
  const slug = currentName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${slug || "widget"}.widget`;
}

function blobDownload(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function exportWidgetFile(): Promise<void> {
  const text = typeof currentPayload?.widgetFile === "string" ? currentPayload.widgetFile : undefined;
  if (!text) return;
  const fileName = fileSlug();
  if (mcpApp) {
    try {
      await mcpApp.downloadFile({
        contents: [
          {
            type: "resource",
            resource: { uri: `file:///${fileName}`, mimeType: "application/json", text },
          },
        ],
      });
      toast(`Saved ${fileName}`);
      return;
    } catch {
      // Host doesn't support ui/download-file; fall through to a blob download.
    }
  }
  try {
    blobDownload(fileName, text);
    toast(`Downloading ${fileName}`);
  } catch {
    toast("Download not available in this host");
  }
}

async function copyWidgetJSON(): Promise<void> {
  if (!currentPayload?.widget) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(currentPayload.widget, null, 2));
    toast("Widget JSON copied");
  } catch {
    toast("Clipboard not available in this host");
  }
}

function attachActionBar(): void {
  if (!currentPayload?.widget) return;
  const bar = document.createElement("div");
  bar.className = "wk-actionbar";
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.textContent = "Copy JSON";
  copyButton.addEventListener("click", () => void copyWidgetJSON());
  bar.appendChild(copyButton);
  if (typeof currentPayload.widgetFile === "string") {
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.textContent = "\u2913 .widget";
    exportButton.title = "Export as a Widget Studio .widget file";
    exportButton.addEventListener("click", () => void exportWidgetFile());
    bar.appendChild(exportButton);
  }
  mount.appendChild(bar);
}

function payloadFromToolResult(result: { structuredContent?: unknown }): WidgetPayload | undefined {
  const structured = result?.structuredContent;
  if (structured && typeof structured === "object") return structured as WidgetPayload;
  return undefined;
}

// --- Bridge 1: MCP Apps (Claude, ChatGPT, other SEP-1865 hosts) -----------

async function connectMcpApps(): Promise<void> {
  const app = new App({ name: "widget-studio", version: "0.1.0" });
  mcpApp = app;

  app.ontoolresult = (result) => {
    showPayload(payloadFromToolResult(result));
  };
  app.onhostcontextchanged = (context) => {
    if (context.theme) applyTheme(context.theme);
    if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
    if (context.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
  };

  await app.connect();
  sendFollowUp = (text) => {
    void app.sendMessage({ role: "user", content: [{ type: "text", text }] }).catch((error) => {
      console.info("[widget-studio] sendMessage rejected:", error);
    });
  };

  const context = app.getHostContext();
  if (context?.theme) applyTheme(context.theme);
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (context?.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
}

function applyTheme(theme: string): void {
  applyDocumentTheme(theme as Parameters<typeof applyDocumentTheme>[0]);
  document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
}

// --- Bridge 2: legacy window.openai (older ChatGPT / Apps SDK hosts) ------

interface LegacyOpenAI {
  toolOutput?: unknown;
  theme?: string;
  sendFollowUpMessage?: (options: { prompt: string }) => void;
}

function connectLegacyOpenAI(openai: LegacyOpenAI): void {
  sendFollowUp = (text) => openai.sendFollowUpMessage?.({ prompt: text });
  const apply = () => {
    if (openai.theme) document.documentElement.dataset.theme = openai.theme === "dark" ? "dark" : "light";
    if (openai.toolOutput && typeof openai.toolOutput === "object") {
      showPayload(openai.toolOutput as WidgetPayload);
    }
  };
  window.addEventListener("openai:set_globals", apply);
  apply();
}

// --- Bridge 3: standalone preview (open widget.html#<base64 json>) --------

function tryStandalonePreview(): boolean {
  const hash = window.location.hash.slice(1);
  if (!hash) return false;
  try {
    const decoded = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(atob(decodeURIComponent(hash)), (c) => c.charCodeAt(0))),
    ) as WidgetPayload;
    showPayload(decoded);
    return true;
  } catch {
    return false;
  }
}

// --- Boot -----------------------------------------------------------------

const legacy = (window as { openai?: LegacyOpenAI }).openai;
if (!tryStandalonePreview()) {
  showPayload(undefined);
  // Run both bridges: whichever delivers data first wins (render is idempotent).
  // The MCP Apps handshake is the standard path; window.openai covers legacy hosts.
  if (legacy) connectLegacyOpenAI(legacy);
  void connectMcpApps().catch((error) => {
    console.info("[widget-studio] MCP Apps bridge unavailable:", error);
  });
}
