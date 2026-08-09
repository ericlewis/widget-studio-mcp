import { Template } from "@huggingface/jinja";

export type WidgetNode = { type: string; [key: string]: unknown };

/**
 * Widget Studio's /convert-widget-to-file returns a Jinja template that expands
 * to ChatKit widget JSON when rendered against the widget state. Templates use
 * the full Jinja feature set ({% set %}/{% endset %} blocks, loops, slicing,
 * `~` concatenation, the `tojson` filter), so a real Jinja engine is required.
 */
export function renderTemplate(
  templateJSON: string,
  state: Record<string, unknown>,
): WidgetNode {
  const rendered = new Template(templateJSON).render(state);
  const parsed = JSON.parse(rendered) as WidgetNode;
  if (typeof parsed !== "object" || parsed === null || typeof parsed.type !== "string") {
    throw new Error("Rendered template is not a widget node tree.");
  }
  return parsed;
}
