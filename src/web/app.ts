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
  try {
    renderWidget(payload.widget, mount, dispatch);
  } catch (error) {
    mount.innerHTML = `<div class="wk-error">Failed to render widget: ${String(error)}</div>`;
  }
}

function payloadFromToolResult(result: { structuredContent?: unknown }): WidgetPayload | undefined {
  const structured = result?.structuredContent;
  if (structured && typeof structured === "object") return structured as WidgetPayload;
  return undefined;
}

// --- Bridge 1: MCP Apps (Claude, ChatGPT, other SEP-1865 hosts) -----------

async function connectMcpApps(): Promise<void> {
  const app = new App({ name: "widget-studio", version: "0.1.0" });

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
