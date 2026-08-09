import { randomUUID } from "node:crypto";

const BASE_URL = "https://widgets.chatkit.studio";
const EDITOR_REFERER = `${BASE_URL}/editor/097539e6-6d66-4cc8-b8d7-824e1e8b0dc8`;

export interface WidgetStudioCreateResponse {
  name: string;
  view: string;
  schema: string;
  state: Record<string, unknown>;
}

export interface WidgetStudioConvertResponse {
  template: string;
}

export interface GeneratedWidget {
  name: string;
  prompt: string;
  widgetJSX: string;
  schema: string;
  state: Record<string, unknown>;
  templateJSON: string;
}

export class WidgetStudioError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = "WidgetStudioError";
  }
}

export class WidgetStudioClient {
  private readonly userID: string;

  constructor(userID?: string) {
    this.userID = userID ?? process.env.WIDGET_STUDIO_USER_ID ?? randomUUID();
  }

  async generateWidget(prompt: string): Promise<GeneratedWidget> {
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
      templateJSON: converted.template,
    };
  }

  private createWidget(prompt: string): Promise<WidgetStudioCreateResponse> {
    return this.post("/create-widget", {
      userId: this.userID,
      prompt,
      attachments: [],
    });
  }

  private convertWidgetToFile(widgetJSX: string): Promise<WidgetStudioConvertResponse> {
    return this.post("/convert-widget-to-file", { widgetJsx: widgetJSX });
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: BASE_URL,
        Referer: EDITOR_REFERER,
        "User-Agent": "WidgetStudioMCP/0.1",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const message = await response.text().catch(() => "No response body");
      throw new WidgetStudioError(
        `Widget Studio request to ${path} failed with HTTP ${response.status}: ${message}`,
        response.status,
      );
    }

    return (await response.json()) as T;
  }
}
