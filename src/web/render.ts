/**
 * Self-contained renderer for ChatKit widget node trees.
 *
 * Renders the hydrated JSON produced by Widget Studio templates (Card /
 * ListView / Basic roots) into DOM. No external dependencies — everything is
 * inlined so the HTML resource works under the strictest host CSP.
 */

import { ICON_PATHS } from "../icons.js";
import { buildChartSVG } from "../chart-svg.js";

export type WidgetNode = { type: string; key?: string; id?: string; [key: string]: unknown };

export interface WidgetAction {
  type: string;
  payload?: Record<string, unknown> | null;
  handler?: "server" | "client";
  loadingBehavior?: string;
  streaming?: boolean;
}

export type ActionDispatcher = (action: WidgetAction, sourceLabel: string) => void;

interface RenderContext {
  dispatch: ActionDispatcher;
  root: HTMLElement;
}

const SPACING_UNIT = 4;

// ---------------------------------------------------------------------------
// Color resolution
// ---------------------------------------------------------------------------

const TOKEN_COLORS: Record<string, string> = {
  prose: "var(--wk-text-prose)",
  primary: "var(--wk-text-primary)",
  emphasis: "var(--wk-text-emphasis)",
  secondary: "var(--wk-text-secondary)",
  tertiary: "var(--wk-text-tertiary)",
  success: "var(--wk-success)",
  warning: "var(--wk-warning)",
  danger: "var(--wk-danger)",
  info: "var(--wk-info)",
  discovery: "var(--wk-discovery)",
  surface: "var(--wk-surface)",
  "surface-secondary": "var(--wk-surface-secondary)",
  "surface-tertiary": "var(--wk-surface-tertiary)",
  "surface-elevated": "var(--wk-surface-elevated)",
  "surface-elevated-secondary": "var(--wk-surface-elevated-secondary)",
  default: "var(--wk-border-default)",
  subtle: "var(--wk-border-subtle)",
  strong: "var(--wk-border-strong)",
  white: "#ffffff",
  black: "#000000",
};

const HUES: Record<string, number> = {
  red: 4, orange: 25, amber: 38, yellow: 46, lime: 84, green: 140, emerald: 158,
  teal: 174, cyan: 190, sky: 202, blue: 220, indigo: 236, violet: 258, purple: 270,
  fuchsia: 290, pink: 330, rose: 350,
};
const GRAYS: Record<string, number> = { gray: 220, slate: 215, zinc: 240, neutral: 0, stone: 25 };
const SHADE_LIGHTNESS: Record<string, number> = {
  "50": 97, "100": 94, "200": 88, "300": 79, "400": 66, "500": 55,
  "600": 47, "700": 39, "800": 30, "900": 22, "950": 14,
};

export function resolveColor(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "object") {
    const themed = value as { light?: string; dark?: string };
    const light = resolveColor(themed.light) ?? "transparent";
    const dark = resolveColor(themed.dark) ?? light;
    return `light-dark(${light}, ${dark})`;
  }
  if (typeof value !== "string") return undefined;
  if (TOKEN_COLORS[value]) return TOKEN_COLORS[value];
  const match = /^([a-z]+)-(\d{2,3})$/.exec(value);
  if (match) {
    const [, hue, shade] = match;
    const lightness = SHADE_LIGHTNESS[shade];
    if (lightness !== undefined) {
      if (GRAYS[hue] !== undefined) return `hsl(${GRAYS[hue]} ${hue === "neutral" ? 0 : 8}% ${lightness}%)`;
      if (HUES[hue] !== undefined) {
        const saturation = lightness > 85 ? 80 : lightness > 60 ? 88 : 72;
        return `hsl(${HUES[hue]} ${saturation}% ${lightness}%)`;
      }
    }
  }
  return value; // raw CSS color
}

// ---------------------------------------------------------------------------
// Sizing helpers
// ---------------------------------------------------------------------------

function spacing(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "number") return `${value * SPACING_UNIT}px`;
  return String(value);
}

function px(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "number") return `${value}px`;
  return String(value);
}

const RADII: Record<string, string> = {
  "2xs": "2px", xs: "4px", sm: "6px", md: "8px", lg: "12px", xl: "16px",
  "2xl": "20px", "3xl": "24px", "4xl": "28px", full: "9999px", "100%": "100%", none: "0",
};

function radius(value: unknown): string | undefined {
  if (value == null) return undefined;
  return RADII[String(value)] ?? px(value);
}

type SpacingObject = { top?: unknown; right?: unknown; bottom?: unknown; left?: unknown; x?: unknown; y?: unknown };

function applySpacingProp(el: HTMLElement, prop: "padding" | "margin", value: unknown): void {
  if (value == null) return;
  if (typeof value === "number" || typeof value === "string") {
    el.style[prop] = spacing(value)!;
    return;
  }
  const sides = value as SpacingObject;
  const top = sides.top ?? sides.y;
  const bottom = sides.bottom ?? sides.y;
  const left = sides.left ?? sides.x;
  const right = sides.right ?? sides.x;
  if (top != null) el.style[`${prop}Top`] = spacing(top)!;
  if (bottom != null) el.style[`${prop}Bottom`] = spacing(bottom)!;
  if (left != null) el.style[`${prop}Left`] = spacing(left)!;
  if (right != null) el.style[`${prop}Right`] = spacing(right)!;
}

function borderCSS(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "number") return `${value}px solid var(--wk-border-default)`;
  if (typeof value === "object" && !Array.isArray(value)) {
    const border = value as { size?: number; color?: unknown; style?: string };
    if (border.size !== undefined || border.color !== undefined || border.style !== undefined) {
      return `${border.size ?? 1}px ${border.style ?? "solid"} ${resolveColor(border.color) ?? "var(--wk-border-default)"}`;
    }
  }
  return undefined;
}

function applyBorders(el: HTMLElement, value: unknown): void {
  if (value == null) return;
  const single = borderCSS(value);
  if (single) {
    el.style.border = single;
    return;
  }
  const sides = value as SpacingObject;
  const top = sides.top ?? sides.y;
  const bottom = sides.bottom ?? sides.y;
  const left = sides.left ?? sides.x;
  const right = sides.right ?? sides.x;
  if (top != null) el.style.borderTop = borderCSS(top)!;
  if (bottom != null) el.style.borderBottom = borderCSS(bottom)!;
  if (left != null) el.style.borderLeft = borderCSS(left)!;
  if (right != null) el.style.borderRight = borderCSS(right)!;
}

const ALIGN_MAP: Record<string, string> = {
  start: "flex-start", center: "center", end: "flex-end", baseline: "baseline", stretch: "stretch",
};
const JUSTIFY_MAP: Record<string, string> = {
  start: "flex-start", center: "center", end: "flex-end",
  between: "space-between", around: "space-around", evenly: "space-evenly", stretch: "stretch",
};

function applyBlockProps(el: HTMLElement, node: WidgetNode): void {
  const style = el.style;
  const height = px(node.height ?? node.size);
  const width = px(node.width ?? node.size);
  if (node.height != null || node.size != null) style.height = height!;
  if (node.width != null || node.size != null) style.width = width!;
  if (node.minHeight != null || node.minSize != null) style.minHeight = px(node.minHeight ?? node.minSize)!;
  if (node.minWidth != null || node.minSize != null) style.minWidth = px(node.minWidth ?? node.minSize)!;
  if (node.maxHeight != null || node.maxSize != null) style.maxHeight = px(node.maxHeight ?? node.maxSize)!;
  if (node.maxWidth != null || node.maxSize != null) style.maxWidth = px(node.maxWidth ?? node.maxSize)!;
  if (node.aspectRatio != null) style.aspectRatio = String(node.aspectRatio);
  const r = radius(node.radius);
  if (r) style.borderRadius = r;
  applySpacingProp(el, "margin", node.margin);
  if (node.flex != null) style.flex = String(node.flex);
}

function applyBoxProps(el: HTMLElement, node: WidgetNode, direction: "row" | "col"): void {
  el.style.display = "flex";
  el.style.flexDirection = direction === "row" ? "row" : "column";
  el.style.minWidth = el.style.minWidth || "0";
  if (node.align != null) el.style.alignItems = ALIGN_MAP[String(node.align)] ?? String(node.align);
  if (node.justify != null) el.style.justifyContent = JUSTIFY_MAP[String(node.justify)] ?? String(node.justify);
  if (node.wrap != null) el.style.flexWrap = String(node.wrap);
  if (node.gap != null) el.style.gap = spacing(node.gap)!;
  applySpacingProp(el, "padding", node.padding);
  applyBorders(el, node.border);
  const background = resolveColor(node.background);
  if (background) el.style.background = background;
  applyBlockProps(el, node);
}

// ---------------------------------------------------------------------------
// Icons — hand-drawn 24x24 stroke paths (lucide-style) for the common set;
// unknown names fall back to a filled dot.
// ---------------------------------------------------------------------------


function renderIcon(name: string, size: string, color?: string): HTMLElement {
  const wrapper = document.createElement("span");
  wrapper.className = `wk-icon wk-icon-${size}`;
  if (color) wrapper.style.color = color;
  const cleaned = name.replace(/^(lucide|vendor):/, "");
  if (cleaned === "check-circle-filled") {
    // Two-tone: filled disc with the check knocked out in the surface color.
    wrapper.innerHTML =
      `<svg viewBox="0 0 24 24" aria-hidden="true">` +
      `<circle cx="12" cy="12" r="9" fill="currentColor"/>` +
      `<path d="M8.6 12.2l2.3 2.3 4.5-4.8" fill="none" stroke="var(--wk-surface)" ` +
      `stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return wrapper;
  }
  const filled = cleaned === "star-filled" || cleaned === "dot";
  const path = ICON_PATHS[cleaned] ?? ICON_PATHS.dot;
  wrapper.innerHTML =
    `<svg viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" ` +
    `stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `<path d="${path}"/></svg>`;
  return wrapper;
}

// ---------------------------------------------------------------------------
// Mini markdown (bold, italic, code, links, headings, lists, paragraphs)
// ---------------------------------------------------------------------------

function escapeHTML(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineMarkdown(text: string): string {
  let html = escapeHTML(text);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  html = html.replace(/_([^_]+)_/g, "<em>$1</em>");
  html = html.replace(
    /\[([^\]]+)\]\((https?:[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  return html;
}

export function renderMarkdown(source: string): HTMLElement {
  const container = document.createElement("div");
  container.className = "wk-markdown";
  const lines = source.split(/\r?\n/);
  let list: HTMLElement | null = null;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      const p = document.createElement("p");
      p.innerHTML = inlineMarkdown(paragraph.join(" "));
      container.appendChild(p);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      container.appendChild(list);
      list = null;
    }
  };

  for (const line of lines) {
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const h = document.createElement(`h${Math.min(heading[1].length + 2, 6)}`);
      h.innerHTML = inlineMarkdown(heading[2]);
      container.appendChild(h);
    } else if (bullet || ordered) {
      flushParagraph();
      const tag = bullet ? "ul" : "ol";
      if (!list || list.tagName.toLowerCase() !== tag) {
        flushList();
        list = document.createElement(tag);
      }
      const li = document.createElement("li");
      li.innerHTML = inlineMarkdown((bullet ?? ordered)![1]);
      list.appendChild(li);
    } else if (line.trim() === "") {
      flushParagraph();
      flushList();
    } else {
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushList();
  return container;
}

// ---------------------------------------------------------------------------
// Form field collection
// ---------------------------------------------------------------------------

function collectFields(scope: HTMLElement): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  const assign = (name: string, value: unknown) => {
    const parts = name.split(".");
    let target = values;
    for (let index = 0; index < parts.length - 1; index += 1) {
      const part = parts[index];
      if (typeof target[part] !== "object" || target[part] === null) target[part] = {};
      target = target[part] as Record<string, unknown>;
    }
    target[parts[parts.length - 1]] = value;
  };

  const fields = scope.querySelectorAll<HTMLElement>("[data-wk-field]");
  for (const field of fields) {
    const name = field.dataset.wkField!;
    if (field instanceof HTMLInputElement) {
      if (field.type === "checkbox") assign(name, field.checked);
      else if (field.type === "radio") {
        if (field.checked) assign(name, field.value);
      } else assign(name, field.value);
    } else if (field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
      assign(name, field.value);
    } else if (field.isContentEditable) {
      assign(name, field.textContent ?? "");
    }
  }
  return values;
}

function actionWithFields(action: WidgetAction, source: HTMLElement, context: RenderContext): WidgetAction {
  const form = source.closest<HTMLElement>("[data-wk-form]") ?? context.root;
  const fields = collectFields(form);
  if (Object.keys(fields).length === 0) return action;
  // Existing payload keys win on collision, matching ChatKit semantics.
  return { ...action, payload: { ...fields, ...(action.payload ?? {}) } };
}

// ---------------------------------------------------------------------------
// Component renderers
// ---------------------------------------------------------------------------

function children(node: WidgetNode): WidgetNode[] {
  const value = node.children;
  if (value == null) return [];
  return Array.isArray(value) ? (value as WidgetNode[]) : [value as WidgetNode];
}

function appendChildren(el: HTMLElement, node: WidgetNode, context: RenderContext): void {
  for (const child of children(node)) {
    const rendered = renderNode(child, context);
    if (rendered) el.appendChild(rendered);
  }
}

function renderTextLike(
  node: WidgetNode,
  className: string,
  sizePrefix: string,
  defaultSize: string,
): HTMLElement {
  const el = document.createElement("div");
  const size = String(node.size ?? defaultSize);
  el.className = `${className} ${sizePrefix}-${size}`;
  el.textContent = String(node.value ?? "");
  const color = resolveColor(node.color);
  if (color) el.style.color = color;
  if (node.weight != null) el.classList.add(`wk-weight-${node.weight}`);
  if (node.textAlign != null) el.style.textAlign = String(node.textAlign);
  if (node.italic) el.style.fontStyle = "italic";
  if (node.lineThrough) el.style.textDecoration = "line-through";
  if (node.width != null) el.style.width = px(node.width)!;
  if (node.truncate || node.maxLines != null) {
    const maxLines = Number(node.maxLines ?? 1);
    if (maxLines <= 1 && node.truncate) {
      el.classList.add("wk-truncate");
    } else {
      el.style.display = "-webkit-box";
      el.style.webkitBoxOrient = "vertical";
      (el.style as unknown as Record<string, string>).webkitLineClamp = String(maxLines);
      el.style.overflow = "hidden";
    }
  }
  if (node.minLines != null) el.style.minHeight = `calc(${Number(node.minLines)} * 1.45em)`;
  return el;
}

function renderStatusBar(status: Record<string, unknown>): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "wk-status";
  if (typeof status.favicon === "string") {
    const img = document.createElement("img");
    img.src = status.favicon;
    img.alt = "";
    img.className = "wk-status-favicon";
    if (status.frame) img.classList.add("wk-status-favicon-frame");
    bar.appendChild(img);
  } else if (typeof status.icon === "string") {
    bar.appendChild(renderIcon(status.icon, "sm"));
  }
  const text = document.createElement("span");
  text.textContent = String(status.text ?? "");
  bar.appendChild(text);
  return bar;
}

const RENDERERS: Record<string, (node: WidgetNode, context: RenderContext) => HTMLElement | null> = {
  Card(node, context) {
    const card = document.createElement("div");
    card.className = `wk-card wk-card-${String(node.size ?? "md")}`;
    if (node.theme === "light" || node.theme === "dark") {
      card.dataset.wkTheme = String(node.theme);
      card.style.colorScheme = String(node.theme);
    }
    if (node.status && typeof node.status === "object") {
      card.appendChild(renderStatusBar(node.status as Record<string, unknown>));
    }
    const body = document.createElement("div");
    body.className = "wk-card-body";
    if (node.asForm) body.dataset.wkForm = "";
    applySpacingProp(body, "padding", node.padding);
    const background = resolveColor(node.background);
    if (background) card.style.background = background;
    applyBorders(card, node.border);
    if (node.collapsed) body.classList.add("wk-collapsed");
    appendChildren(body, node, context);
    card.appendChild(body);

    const confirm = node.confirm as { label?: string; action?: WidgetAction } | undefined;
    const cancel = node.cancel as { label?: string; action?: WidgetAction } | undefined;
    if (confirm || cancel) {
      const footer = document.createElement("div");
      footer.className = "wk-card-footer";
      for (const [entry, kind] of [[cancel, "secondary"], [confirm, "primary"]] as const) {
        if (!entry) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.className = `wk-button wk-button-${kind} wk-button-size-md`;
        button.textContent = entry.label ?? (kind === "primary" ? "Confirm" : "Cancel");
        if (entry.action) {
          const action = entry.action;
          button.addEventListener("click", () => {
            context.dispatch(actionWithFields(action, button, context), entry.label ?? kind);
          });
        }
        footer.appendChild(button);
      }
      card.appendChild(footer);
    }
    return card;
  },

  ListView(node, context) {
    const list = document.createElement("div");
    list.className = "wk-listview";
    if (node.theme === "light" || node.theme === "dark") {
      list.dataset.wkTheme = String(node.theme);
      list.style.colorScheme = String(node.theme);
    }
    if (node.status && typeof node.status === "object") {
      list.appendChild(renderStatusBar(node.status as Record<string, unknown>));
    }
    const items = children(node);
    const limit = typeof node.limit === "number" ? node.limit : items.length;
    const visible = items.slice(0, limit);
    const hidden = items.slice(limit);
    for (const item of visible) {
      const rendered = renderNode(item, context);
      if (rendered) list.appendChild(rendered);
    }
    if (hidden.length > 0) {
      const rest = document.createElement("div");
      rest.style.display = "none";
      for (const item of hidden) {
        const rendered = renderNode(item, context);
        if (rendered) rest.appendChild(rendered);
      }
      const more = document.createElement("button");
      more.type = "button";
      more.className = "wk-show-more";
      more.textContent = `Show ${hidden.length} more`;
      more.addEventListener("click", () => {
        rest.style.display = "";
        more.remove();
      });
      list.appendChild(rest);
      list.appendChild(more);
    }
    return list;
  },

  ListViewItem(node, context) {
    const item = document.createElement("div");
    item.className = "wk-listview-item";
    item.style.display = "flex";
    item.style.alignItems = node.align != null ? (ALIGN_MAP[String(node.align)] ?? "center") : "center";
    if (node.gap != null) item.style.gap = spacing(node.gap)!;
    appendChildren(item, node, context);
    const action = node.onClickAction as WidgetAction | undefined;
    if (action) {
      item.classList.add("wk-clickable");
      item.setAttribute("role", "button");
      item.tabIndex = 0;
      const fire = () => context.dispatch(actionWithFields(action, item, context), item.textContent?.slice(0, 60) ?? "list item");
      item.addEventListener("click", fire);
      item.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          fire();
        }
      });
    }
    return item;
  },

  Basic(node, context) {
    const el = document.createElement("div");
    el.className = "wk-basic";
    applyBoxProps(el, node, node.direction === "row" ? "row" : "col");
    if (node.theme === "light" || node.theme === "dark") {
      el.dataset.wkTheme = String(node.theme);
      el.style.colorScheme = String(node.theme);
    }
    appendChildren(el, node, context);
    return el;
  },

  Box(node, context) {
    const el = document.createElement("div");
    applyBoxProps(el, node, node.direction === "row" ? "row" : "col");
    appendChildren(el, node, context);
    return el;
  },

  Row(node, context) {
    const el = document.createElement("div");
    applyBoxProps(el, node, "row");
    if (node.align == null) el.style.alignItems = "center";
    appendChildren(el, node, context);
    return el;
  },

  Col(node, context) {
    const el = document.createElement("div");
    applyBoxProps(el, node, "col");
    appendChildren(el, node, context);
    return el;
  },

  Form(node, context) {
    const el = document.createElement("div");
    el.dataset.wkForm = "";
    applyBoxProps(el, node, node.direction === "row" ? "row" : "col");
    appendChildren(el, node, context);
    const submitAction = node.onSubmitAction as WidgetAction | undefined;
    if (submitAction) {
      el.addEventListener("wk-submit", () => {
        context.dispatch(actionWithFields(submitAction, el, context), "form submit");
      });
    }
    return el;
  },

  Text(node) {
    const el = renderTextLike(node, "wk-text", "wk-text", "md");
    const editable = node.editable as false | Record<string, unknown> | undefined;
    if (editable && typeof editable === "object") {
      const input = document.createElement("input");
      input.type = "text";
      input.className = el.className + " wk-text-editable";
      input.value = String(node.value ?? "");
      input.dataset.wkField = String(editable.name ?? "");
      if (editable.placeholder) input.placeholder = String(editable.placeholder);
      if (editable.required) input.required = true;
      if (editable.pattern) input.pattern = String(editable.pattern);
      input.style.cssText = el.style.cssText;
      return input as unknown as HTMLElement;
    }
    return el;
  },

  Title(node) {
    return renderTextLike(node, "wk-title", "wk-title", "md");
  },

  Caption(node) {
    return renderTextLike(node, "wk-caption", "wk-caption", "md");
  },

  Markdown(node) {
    return renderMarkdown(String(node.value ?? ""));
  },

  Badge(node) {
    const el = document.createElement("span");
    const color = String(node.color ?? "secondary");
    const variant = String(node.variant ?? "soft");
    el.className = `wk-badge wk-badge-${color} wk-badge-variant-${variant} wk-badge-size-${String(node.size ?? "md")}`;
    if (node.pill !== false) el.classList.add("wk-pill");
    el.textContent = String(node.label ?? "");
    return el;
  },

  Icon(node) {
    return renderIcon(String(node.name ?? "dot"), String(node.size ?? "md"), resolveColor(node.color));
  },

  Image(node) {
    const img = document.createElement("img");
    img.className = "wk-image";
    img.src = String(node.src ?? "");
    img.alt = String(node.alt ?? "");
    if (node.fit != null) img.style.objectFit = String(node.fit);
    if (node.position != null) img.style.objectPosition = String(node.position);
    if (node.frame) img.classList.add("wk-image-frame");
    const background = resolveColor(node.background);
    if (background) img.style.background = background;
    applyBlockProps(img, node);
    img.addEventListener("error", () => {
      const fallback = document.createElement("div");
      fallback.className = "wk-image wk-image-fallback";
      fallback.style.cssText = img.style.cssText;
      fallback.appendChild(renderIcon("images", "md"));
      img.replaceWith(fallback);
    });
    return img as unknown as HTMLElement;
  },

  Button(node, context) {
    const button = document.createElement("button");
    button.type = "button";
    const style = node.style === "primary" || node.color === "primary" ? "primary" : "secondary";
    button.className = `wk-button wk-button-${style} wk-button-size-${String(node.size ?? "md")}`;
    if (node.variant != null) button.classList.add(`wk-button-variant-${node.variant}`);
    if (node.color != null) button.classList.add(`wk-button-color-${node.color}`);
    if (node.pill) button.classList.add("wk-pill");
    if (node.block) button.style.width = "100%";
    if (node.uniform) button.classList.add("wk-button-uniform");
    if (node.disabled) button.disabled = true;
    if (node.iconStart != null) button.appendChild(renderIcon(String(node.iconStart), "sm"));
    if (node.label != null) {
      const label = document.createElement("span");
      label.textContent = String(node.label);
      button.appendChild(label);
    }
    if (node.iconEnd != null) button.appendChild(renderIcon(String(node.iconEnd), "sm"));
    const action = node.onClickAction as WidgetAction | undefined;
    button.addEventListener("click", () => {
      if (node.submit) {
        const form = button.closest("[data-wk-form]");
        form?.dispatchEvent(new CustomEvent("wk-submit"));
      }
      if (action) {
        context.dispatch(actionWithFields(action, button, context), String(node.label ?? "button"));
      }
    });
    return button;
  },

  Divider(node) {
    const el = document.createElement("hr");
    el.className = "wk-divider";
    const color = resolveColor(node.color);
    if (color) el.style.borderColor = color;
    if (node.size != null) el.style.borderTopWidth = px(node.size)!;
    if (node.spacing != null) {
      el.style.marginTop = spacing(node.spacing)!;
      el.style.marginBottom = spacing(node.spacing)!;
    }
    if (node.flush) el.classList.add("wk-divider-flush");
    return el;
  },

  Spacer(node) {
    const el = document.createElement("div");
    el.className = "wk-spacer";
    if (node.minSize != null) el.style.minWidth = el.style.minHeight = px(node.minSize)!;
    return el;
  },

  Select(node, context) {
    const select = document.createElement("select");
    select.className = `wk-control wk-control-size-${String(node.size ?? "md")}`;
    select.dataset.wkField = String(node.name ?? "");
    if (node.disabled) select.disabled = true;
    if (node.block) select.style.width = "100%";
    if (node.placeholder != null) {
      const option = document.createElement("option");
      option.value = "";
      option.disabled = true;
      option.selected = node.defaultValue == null;
      option.textContent = String(node.placeholder);
      select.appendChild(option);
    }
    for (const raw of (node.options as Array<Record<string, unknown>> | undefined) ?? []) {
      const option = document.createElement("option");
      option.value = String(raw.value ?? "");
      option.textContent = String(raw.label ?? raw.value ?? "");
      if (raw.disabled) option.disabled = true;
      if (node.defaultValue != null && raw.value === node.defaultValue) option.selected = true;
      select.appendChild(option);
    }
    const action = node.onChangeAction as WidgetAction | undefined;
    if (action) {
      select.addEventListener("change", () => {
        context.dispatch(actionWithFields(action, select, context), `select ${node.name}`);
      });
    }
    return select as unknown as HTMLElement;
  },

  DatePicker(node, context) {
    const input = document.createElement("input");
    input.type = "date";
    input.className = `wk-control wk-control-size-${String(node.size ?? "md")}`;
    input.dataset.wkField = String(node.name ?? "");
    if (node.defaultValue != null) input.value = String(node.defaultValue).slice(0, 10);
    if (node.min != null) input.min = String(node.min).slice(0, 10);
    if (node.max != null) input.max = String(node.max).slice(0, 10);
    if (node.disabled) input.disabled = true;
    if (node.block) input.style.width = "100%";
    const action = node.onChangeAction as WidgetAction | undefined;
    if (action) {
      input.addEventListener("change", () => {
        context.dispatch(actionWithFields(action, input, context), `date ${node.name}`);
      });
    }
    return input as unknown as HTMLElement;
  },

  Checkbox(node, context) {
    const label = document.createElement("label");
    label.className = "wk-checkbox";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.wkField = String(node.name ?? "");
    if (node.defaultChecked) input.checked = true;
    if (node.disabled) input.disabled = true;
    if (node.required) input.required = true;
    label.appendChild(input);
    if (node.label != null) {
      const span = document.createElement("span");
      span.textContent = String(node.label);
      label.appendChild(span);
    }
    const action = node.onChangeAction as WidgetAction | undefined;
    if (action) {
      input.addEventListener("change", () => {
        context.dispatch(actionWithFields(action, input, context), `checkbox ${node.name}`);
      });
    }
    return label;
  },

  Input(node) {
    const input = document.createElement("input");
    input.type = String(node.inputType ?? "text");
    input.className = `wk-control wk-control-size-${String(node.size ?? "md")}`;
    input.dataset.wkField = String(node.name ?? "");
    if (node.defaultValue != null) input.value = String(node.defaultValue);
    if (node.placeholder != null) input.placeholder = String(node.placeholder);
    if (node.required) input.required = true;
    if (node.pattern != null) input.pattern = String(node.pattern);
    if (node.disabled) input.disabled = true;
    if (node.pill) input.classList.add("wk-pill");
    return input as unknown as HTMLElement;
  },

  Textarea(node) {
    const textarea = document.createElement("textarea");
    textarea.className = `wk-control wk-control-textarea`;
    textarea.dataset.wkField = String(node.name ?? "");
    textarea.rows = Number(node.rows ?? 3);
    if (node.defaultValue != null) textarea.value = String(node.defaultValue);
    if (node.placeholder != null) textarea.placeholder = String(node.placeholder);
    if (node.required) textarea.required = true;
    if (node.disabled) textarea.disabled = true;
    return textarea as unknown as HTMLElement;
  },

  Label(node) {
    const el = document.createElement("label");
    el.className = `wk-label wk-text-${String(node.size ?? "sm")}`;
    el.textContent = String(node.value ?? "");
    if (node.weight != null) el.classList.add(`wk-weight-${node.weight}`);
    const color = resolveColor(node.color);
    if (color) el.style.color = color;
    return el;
  },

  RadioGroup(node, context) {
    const group = document.createElement("div");
    group.className = "wk-radiogroup";
    group.style.display = "flex";
    group.style.flexDirection = node.direction === "row" ? "row" : "column";
    group.style.gap = "8px";
    if (node.ariaLabel != null) group.setAttribute("aria-label", String(node.ariaLabel));
    const name = String(node.name ?? "radio");
    const groupId = `wk-radio-${Math.floor(Math.random() * 1e9)}`;
    for (const raw of (node.options as Array<Record<string, unknown>> | undefined) ?? []) {
      const label = document.createElement("label");
      label.className = "wk-checkbox";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = groupId;
      input.value = String(raw.value ?? "");
      input.dataset.wkField = name;
      if (node.defaultValue != null && raw.value === node.defaultValue) input.checked = true;
      if (raw.disabled || node.disabled) input.disabled = true;
      label.appendChild(input);
      const span = document.createElement("span");
      span.textContent = String(raw.label ?? raw.value ?? "");
      label.appendChild(span);
      group.appendChild(label);
      const action = node.onChangeAction as WidgetAction | undefined;
      if (action) {
        input.addEventListener("change", () => {
          context.dispatch(actionWithFields(action, input, context), `radio ${name}`);
        });
      }
    }
    return group;
  },

  Transition(node, context) {
    const items = children(node);
    const el = document.createElement("div");
    el.className = "wk-transition";
    for (const child of items) {
      const rendered = renderNode(child, context);
      if (rendered) el.appendChild(rendered);
    }
    return el;
  },

  Chart(node) {
    return renderChart(node);
  },

  Table(node, context) {
    const wrapper = document.createElement("div");
    wrapper.className = "wk-table-wrapper";
    const table = document.createElement("table");
    table.className = "wk-table";
    for (const row of children(node)) {
      const rendered = renderNode(row, context);
      if (rendered) table.appendChild(rendered);
    }
    wrapper.appendChild(table);
    return wrapper;
  },

  "Table.Row"(node, context) {
    const tr = document.createElement("tr");
    if (node.header) tr.className = "wk-table-header";
    for (const cell of children(node)) {
      const rendered = renderNode(cell, context);
      if (rendered) tr.appendChild(rendered);
    }
    return tr as unknown as HTMLElement;
  },

  "Table.Cell"(node, context) {
    const parentIsHeader = false;
    const td = document.createElement(parentIsHeader ? "th" : "td");
    if (node.colSpan != null) (td as HTMLTableCellElement).colSpan = Number(node.colSpan);
    if (node.rowSpan != null) (td as HTMLTableCellElement).rowSpan = Number(node.rowSpan);
    if (node.align != null) td.style.textAlign = String(node.align);
    if (node.vAlign != null) td.style.verticalAlign = String(node.vAlign);
    if (node.width != null) td.style.width = px(node.width)!;
    applySpacingProp(td, "padding", node.padding);
    appendChildren(td, node, context);
    return td as unknown as HTMLElement;
  },
};

// ---------------------------------------------------------------------------
// Chart (SVG bar / line / area)
// ---------------------------------------------------------------------------

function renderChart(node: WidgetNode): HTMLElement {
  const container = document.createElement("div");
  container.className = "wk-chart";
  // The height/size props control the drawing height, not the container box.
  applyBlockProps(container, { ...node, height: undefined, size: undefined, minHeight: undefined, maxHeight: undefined });

  const result = buildChartSVG(node, {
    gridColor: "var(--wk-border-subtle)",
    labelColor: "var(--wk-text-tertiary)",
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
    resolveSeriesColor: (token) => resolveColor(token),
  });
  if (!result) {
    container.textContent = "No chart data";
    return container;
  }
  container.innerHTML = result.svg.replace("<svg ", '<svg class="wk-chart-svg" role="img" ');

  if (result.legend.length > 0) {
    const legend = document.createElement("div");
    legend.className = "wk-chart-legend";
    for (const entry of result.legend) {
      const item = document.createElement("span");
      item.className = "wk-chart-legend-entry";
      const swatch = document.createElement("span");
      swatch.className = "wk-chart-swatch";
      swatch.style.background = entry.color;
      item.appendChild(swatch);
      item.appendChild(document.createTextNode(entry.label));
      legend.appendChild(item);
    }
    container.appendChild(legend);
  }
  return container;
}

// ---------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------

export function renderNode(node: WidgetNode, context: RenderContext): HTMLElement | null {
  if (!node || typeof node !== "object" || typeof node.type !== "string") return null;
  const renderer = RENDERERS[node.type];
  if (renderer) return renderer(node, context);
  // Unknown component: render children in a column so content still shows.
  if (node.children != null) {
    const el = document.createElement("div");
    el.style.display = "flex";
    el.style.flexDirection = "column";
    el.style.gap = "8px";
    appendChildren(el, node, context);
    return el;
  }
  return null;
}

export function renderWidget(rootNode: WidgetNode, mount: HTMLElement, dispatch: ActionDispatcher): void {
  mount.textContent = "";
  const context: RenderContext = { dispatch, root: mount };
  const rendered = renderNode(rootNode, context);
  if (rendered) mount.appendChild(rendered);
}
