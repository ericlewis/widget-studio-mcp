import { createRequire as __createRequire } from "node:module";const require = __createRequire(import.meta.url);

// src/widget-studio.ts
import { randomUUID } from "node:crypto";
var BASE_URL = "https://widgets.chatkit.studio";
var EDITOR_REFERER = `${BASE_URL}/editor/097539e6-6d66-4cc8-b8d7-824e1e8b0dc8`;
var WidgetStudioError = class extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.name = "WidgetStudioError";
  }
  statusCode;
};
var WidgetStudioClient = class {
  userID;
  constructor(userID) {
    this.userID = userID ?? process.env.WIDGET_STUDIO_USER_ID ?? randomUUID();
  }
  async generateWidget(prompt) {
    const trimmed = prompt.trim();
    if (!trimmed) {
      throw new WidgetStudioError("Enter a prompt before generating a widget.");
    }
    const created = await this.createWidget(trimmed);
    const converted = await this.convertWidgetToFile(created.view);
    return {
      name: created.name,
      prompt: trimmed,
      widgetJSX: created.view,
      schema: created.schema,
      state: created.state,
      templateJSON: converted.template
    };
  }
  createWidget(prompt) {
    return this.post("/create-widget", {
      userId: this.userID,
      prompt,
      attachments: []
    });
  }
  convertWidgetToFile(widgetJSX) {
    return this.post("/convert-widget-to-file", { widgetJsx: widgetJSX });
  }
  async post(path, body) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: BASE_URL,
        Referer: EDITOR_REFERER,
        "User-Agent": "WidgetStudioMCP/0.1"
      },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      const message = await response.text().catch(() => "No response body");
      throw new WidgetStudioError(
        `Widget Studio request to ${path} failed with HTTP ${response.status}: ${message}`,
        response.status
      );
    }
    return await response.json();
  }
};
export {
  WidgetStudioClient,
  WidgetStudioError
};
