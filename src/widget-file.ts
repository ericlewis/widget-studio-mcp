import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { WidgetNode } from "./template.js";

/**
 * Builds `.widget` files — the export format of the Widget Studio web editor,
 * mirrored from openai/chatkit-python's test assets:
 *   { version, name, template, jsonSchema, outputJsonPreview, encodedWidget }
 * where encodedWidget is base64url JSON of the Studio project state
 * (id, name, view JSX, defaultState, schemaMode, jsonSchema, schema, states,
 * *Validity flags). Files round-trip into the editor at widgets.chatkit.studio.
 */

export interface WidgetFileInputs {
  name: string;
  widgetJSX: string;
  templateJSON: string;
  state: Record<string, unknown>;
  schemaSource: string;
  widget: WidgetNode;
}

function studioId(): string {
  return `wig_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

/**
 * The generator returns the state schema as zod source
 * (`import { z } from "zod" ... export default WidgetState`). Evaluate it
 * against our own zod and convert natively; fall back to inferring a schema
 * from the state values if the source doesn't evaluate.
 */
export function jsonSchemaFromZodSource(
  schemaSource: string,
  state: Record<string, unknown>,
): Record<string, unknown> {
  try {
    const exported = /export default\s+(\w+)/.exec(schemaSource)?.[1] ?? "WidgetState";
    const body = schemaSource
      .replace(/^import[^\n]*$/gm, "")
      .replace(/^export default[^\n]*$/gm, "");
    const factory = new Function("z", `"use strict";${body};return ${exported};`);
    const schema = factory(z) as z.ZodType;
    return z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  } catch {
    return inferJSONSchema(state);
  }
}

function inferJSONSchema(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) {
    return { type: "array", items: value.length > 0 ? inferJSONSchema(value[0]) : {} };
  }
  if (value !== null && typeof value === "object") {
    const properties: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) properties[key] = inferJSONSchema(entry);
    return {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    };
  }
  return { type: typeof value === "number" ? "number" : typeof value === "boolean" ? "boolean" : "string" };
}

export function buildWidgetFile(inputs: WidgetFileInputs): Record<string, unknown> {
  const jsonSchema = jsonSchemaFromZodSource(inputs.schemaSource, inputs.state);
  const project = {
    id: studioId(),
    name: inputs.name,
    view: inputs.widgetJSX,
    defaultState: inputs.state,
    schemaMode: "zod",
    jsonSchema,
    schema: inputs.schemaSource,
    states: [],
    schemaValidity: "valid",
    viewValidity: "valid",
    defaultStateValidity: "valid",
  };
  const encodedWidget = Buffer.from(JSON.stringify(project), "utf8")
    .toString("base64url");

  return {
    version: "1.0",
    name: inputs.name,
    template: inputs.templateJSON,
    jsonSchema,
    outputJsonPreview: inputs.widget,
    encodedWidget,
  };
}

export function widgetFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "widget"}.widget`;
}
