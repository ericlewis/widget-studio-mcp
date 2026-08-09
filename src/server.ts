import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  getUiCapability,
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { WidgetStudioClient } from "./widget-studio.js";
import { renderTemplate, type WidgetNode } from "./template.js";
import { imageRenderingUnavailableReason, renderWidgetPNG } from "./image.js";

const WIDGET_RESOURCE_URI = "ui://widget-studio/widget.html";

function packageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      version?: string;
    };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/**
 * PNG fallback policy. "auto" attaches an image only when the client did not
 * advertise the MCP Apps capability (so hosts that render the iframe don't get
 * a duplicate picture). "always"/"never" force it either way.
 */
export type ImageMode = "auto" | "always" | "never";

function loadWidgetHTML(): string {
  return readFileSync(new URL("./widget.html", import.meta.url), "utf8");
}

interface WidgetResultOptions {
  name: string;
  widget: WidgetNode;
  state: Record<string, unknown>;
  summary: string;
  extra?: Record<string, unknown>;
}

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };

async function widgetResult(
  server: McpServer,
  imageMode: ImageMode,
  { name, widget, state, summary, extra }: WidgetResultOptions,
) {
  const content: ContentBlock[] = [];

  const clientRendersApps = Boolean(getUiCapability(server.server.getClientCapabilities()));
  const wantImage = imageMode === "always" || (imageMode === "auto" && !clientRendersApps);
  if (wantImage) {
    const image = await renderWidgetPNG({ name, widget });
    if (image) {
      content.push({ type: "image", data: image.data, mimeType: image.mimeType });
      summary += " A PNG rendering of the widget is attached.";
    } else {
      const reason = imageRenderingUnavailableReason();
      if (reason) summary += ` (${reason})`;
    }
  }
  content.push({ type: "text", text: summary });

  return {
    content,
    // structuredContent is the UI's data channel; the iframe renders `widget`.
    structuredContent: { name, widget, state, ...extra },
  };
}

export function createServer(imageMode: ImageMode = resolveImageMode("auto")): McpServer {
  const server = new McpServer({ name: "widget-studio", version: packageVersion() });
  const client = new WidgetStudioClient();

  // Legacy Apps SDK aliases sit alongside the standard `_meta.ui` key so the
  // tools also render on older ChatGPT builds that predate native MCP Apps.
  const uiMeta = {
    ui: { resourceUri: WIDGET_RESOURCE_URI, prefersBorder: false },
    "openai/outputTemplate": WIDGET_RESOURCE_URI,
    "openai/widgetAccessible": true,
  };

  registerAppTool(
    server,
    "generate_widget",
    {
      title: "Generate a widget",
      description:
        "Generate a rich inline UI widget from a natural-language prompt using the Widget Studio " +
        "designer. This is the primary way to create widgets. Prompt recipe: name the widget kind " +
        "('a weather card', 'a leaderboard', 'a boarding pass'), enumerate ALL real data it should " +
        "show (every number, name, and label — the generator renders exactly what you give it and " +
        "invents placeholders for what you omit), and add layout/style hints when you care " +
        "('use the Table component', 'with a bar chart', 'dark-themed', 'compact'). " +
        "For static widgets add 'display only, no buttons' — otherwise the generator may invent " +
        "buttons with made-up action types. " +
        "Takes 20-60 seconds. To iterate, call again with a refined prompt that restates everything " +
        "plus the changes (the service is stateless); for tiny tweaks, edit the returned widget " +
        "JSON and use display_widget instead.",
      inputSchema: {
        prompt: z
          .string()
          .describe(
            "Natural-language description of the widget, including the data it should show.",
          ),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
      _meta: uiMeta,
    },
    async ({ prompt }) => {
      const generated = await client.generateWidget(prompt);
      const widget = renderTemplate(generated.templateJSON, generated.state);
      return widgetResult(server, imageMode, {
        name: generated.name,
        widget,
        state: generated.state,
        summary:
          `Generated widget "${generated.name}" — it is rendered inline for the user. ` +
          `Widget state: ${JSON.stringify(generated.state)}`,
        extra: { widgetJSX: generated.widgetJSX, template: generated.templateJSON },
      });
    },
  );

  registerAppTool(
    server,
    "display_widget",
    {
      title: "Display a widget",
      description:
        "Instantly re-render a widget JSON tree from a previous generate_widget result — " +
        "as-is, or with small edits (fix a label, change a color, update a value). " +
        "Pass the complete widget node tree as JSON. For new widgets or layout changes, " +
        "prefer generate_widget.",
      inputSchema: {
        widget: z
          .string()
          .describe(
            'ChatKit widget node tree as a JSON string. Root must be {"type":"Card"|"ListView"|"Basic",...}.',
          ),
        name: z.string().optional().describe("Display name for the widget."),
      },
      annotations: { readOnlyHint: true },
      _meta: uiMeta,
    },
    async ({ widget: widgetJSON, name }) => {
      let widget: WidgetNode;
      try {
        widget = JSON.parse(widgetJSON) as WidgetNode;
      } catch (error) {
        return {
          content: [
            { type: "text" as const, text: `Invalid widget JSON: ${String(error)}` },
          ],
          isError: true,
        };
      }
      if (!widget || typeof widget.type !== "string") {
        return {
          content: [
            {
              type: "text" as const,
              text: 'Invalid widget: root must be an object with a "type" of Card, ListView, or Basic.',
            },
          ],
          isError: true,
        };
      }
      const widgetName = name ?? "Widget";
      return widgetResult(server, imageMode, {
        name: widgetName,
        widget,
        state: {},
        summary: `Displayed widget "${widgetName}" inline for the user.`,
      });
    },
  );

  registerAppResource(
    server,
    "Widget Studio Renderer",
    WIDGET_RESOURCE_URI,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [
        {
          uri: WIDGET_RESOURCE_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: loadWidgetHTML(),
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    }),
  );

  return server;
}

export function resolveImageMode(fallback: ImageMode): ImageMode {
  const raw = process.env.WIDGET_STUDIO_IMAGE;
  if (raw === "auto" || raw === "always" || raw === "never") return raw;
  return fallback;
}
