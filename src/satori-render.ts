import type { WidgetNode } from "./template.js";
import { iconSVG } from "./icons.js";
import { buildChartSVG } from "./chart-svg.js";
import { DARK, LIGHT, RADII, resolveColorConcrete, withAlpha, type Palette } from "./theme.js";

/**
 * ChatKit widget tree → satori element tree. Satori (pure JS/WASM flexbox
 * layout + SVG output) replaces the old headless-browser screenshot path, so
 * PNG rendering needs no playwright/puppeteer/system browser at all.
 *
 * Satori elements are `{type, props: {style, children, ...}}` with a CSS
 * subset: every non-text node must be display:flex.
 */

type SatoriNode =
  | { type: string; props: Record<string, unknown> }
  | string;

interface Context {
  theme: "light" | "dark";
  palette: Palette;
  /** Best-effort content-box width, used to size charts and full-bleed rules. */
  width: number;
}

const SPACING_UNIT = 4;
const FONT = "Inter";

const TEXT_SIZES: Record<string, number> = { xs: 11, sm: 12.5, md: 14, lg: 16, xl: 18 };
const TITLE_SIZES: Record<string, number> = { sm: 15, md: 17, lg: 20, xl: 24, "2xl": 28, "3xl": 32, "4xl": 38, "5xl": 44 };
const CAPTION_SIZES: Record<string, number> = { sm: 11, md: 12, lg: 13 };
const ICON_SIZES: Record<string, number> = { xs: 12, sm: 14, md: 17, lg: 20, xl: 24, "2xl": 28, "3xl": 34 };
const WEIGHTS: Record<string, number> = { normal: 400, medium: 500, semibold: 600, bold: 700 };
const CARD_WIDTHS: Record<string, number> = { sm: 360, md: 480, lg: 640 };
const BADGE_SIZES: Record<string, { fontSize: number; padding: string }> = {
  sm: { fontSize: 10.5, padding: "1px 7px" },
  md: { fontSize: 12, padding: "2px 9px" },
  lg: { fontSize: 13, padding: "3px 11px" },
};
const BUTTON_SIZES: Record<string, { fontSize: number; padding: string }> = {
  "3xs": { fontSize: 11, padding: "1px 6px" }, "2xs": { fontSize: 11, padding: "2px 8px" },
  xs: { fontSize: 12, padding: "3px 10px" }, sm: { fontSize: 12.5, padding: "4px 12px" },
  md: { fontSize: 13.5, padding: "6px 14px" }, lg: { fontSize: 14.5, padding: "8px 18px" },
  xl: { fontSize: 16, padding: "10px 22px" }, "2xl": { fontSize: 17, padding: "12px 26px" },
  "3xl": { fontSize: 18, padding: "14px 30px" },
};

const ALIGN: Record<string, string> = { start: "flex-start", center: "center", end: "flex-end", baseline: "baseline", stretch: "stretch" };
const JUSTIFY: Record<string, string> = {
  start: "flex-start", center: "center", end: "flex-end",
  between: "space-between", around: "space-around", evenly: "space-evenly", stretch: "stretch",
};

function el(type: string, style: Record<string, unknown>, children?: SatoriNode[] | string, extra?: Record<string, unknown>): SatoriNode {
  return { type, props: { style, children, ...(extra ?? {}) } };
}

function spacing(value: unknown): number | string | undefined {
  if (value == null) return undefined;
  if (typeof value === "number") return value * SPACING_UNIT;
  return String(value);
}

function radius(value: unknown): number | string | undefined {
  if (value == null) return undefined;
  const named = RADII[String(value)];
  if (named !== undefined) return named;
  if (String(value) === "100%") return "100%";
  return typeof value === "number" ? value : String(value);
}

function color(value: unknown, context: Context): string | undefined {
  return resolveColorConcrete(value, context.palette, context.theme);
}

function svgDataURI(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function children(node: WidgetNode): WidgetNode[] {
  const value = node.children;
  if (value == null) return [];
  return Array.isArray(value) ? (value as WidgetNode[]) : [value as WidgetNode];
}

function applySpacingSides(style: Record<string, unknown>, prefix: "padding" | "margin", value: unknown): void {
  if (value == null) return;
  if (typeof value === "number" || typeof value === "string") {
    style[prefix] = spacing(value);
    return;
  }
  const sides = value as Record<string, unknown>;
  const top = sides.top ?? sides.y;
  const bottom = sides.bottom ?? sides.y;
  const left = sides.left ?? sides.x;
  const right = sides.right ?? sides.x;
  if (top != null) style[`${prefix}Top`] = spacing(top);
  if (bottom != null) style[`${prefix}Bottom`] = spacing(bottom);
  if (left != null) style[`${prefix}Left`] = spacing(left);
  if (right != null) style[`${prefix}Right`] = spacing(right);
}

function borderCSS(value: unknown, context: Context): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "number") return `${value}px solid ${context.palette.borderDefault}`;
  if (typeof value === "object" && !Array.isArray(value)) {
    const border = value as { size?: number; color?: unknown; style?: string };
    if (border.size !== undefined || border.color !== undefined || border.style !== undefined) {
      return `${border.size ?? 1}px ${border.style ?? "solid"} ${color(border.color, context) ?? context.palette.borderDefault}`;
    }
  }
  return undefined;
}

function boxStyle(node: WidgetNode, direction: "row" | "column", context: Context): Record<string, unknown> {
  const style: Record<string, unknown> = { display: "flex", flexDirection: direction };
  if (node.align != null) style.alignItems = ALIGN[String(node.align)] ?? String(node.align);
  if (node.justify != null) style.justifyContent = JUSTIFY[String(node.justify)] ?? String(node.justify);
  if (node.wrap != null) style.flexWrap = String(node.wrap);
  if (node.gap != null) style.gap = spacing(node.gap);
  applySpacingSides(style, "padding", node.padding);
  applySpacingSides(style, "margin", node.margin);
  const single = borderCSS(node.border, context);
  if (single) style.border = single;
  else if (node.border != null && typeof node.border === "object") {
    const sides = node.border as Record<string, unknown>;
    for (const [side, cssSide] of [["top", "borderTop"], ["bottom", "borderBottom"], ["left", "borderLeft"], ["right", "borderRight"]] as const) {
      const entry = sides[side] ?? sides[side === "top" || side === "bottom" ? "y" : "x"];
      const css = borderCSS(entry, context);
      if (css) style[cssSide] = css;
    }
  }
  const background = color(node.background, context);
  if (background) style.backgroundColor = background;
  if (node.height != null || node.size != null) style.height = node.height ?? node.size;
  if (node.width != null || node.size != null) style.width = node.width ?? node.size;
  if (node.minHeight != null || node.minSize != null) style.minHeight = node.minHeight ?? node.minSize;
  if (node.minWidth != null || node.minSize != null) style.minWidth = node.minWidth ?? node.minSize;
  if (node.maxHeight != null || node.maxSize != null) style.maxHeight = node.maxHeight ?? node.maxSize;
  if (node.maxWidth != null || node.maxSize != null) style.maxWidth = node.maxWidth ?? node.maxSize;
  const r = radius(node.radius);
  if (r !== undefined) style.borderRadius = r;
  if (node.flex != null) style.flexGrow = Number(node.flex) || 1;
  return style;
}

function innerWidth(context: Context, node: WidgetNode, fallbackPadding: number): number {
  const pad = typeof node.padding === "number" ? node.padding * SPACING_UNIT : fallbackPadding;
  return Math.max(80, context.width - pad * 2);
}

function textNode(node: WidgetNode, context: Context, kind: "text" | "title" | "caption"): SatoriNode {
  const sizes = kind === "title" ? TITLE_SIZES : kind === "caption" ? CAPTION_SIZES : TEXT_SIZES;
  const fontSize = sizes[String(node.size ?? "md")] ?? sizes.md;
  const style: Record<string, unknown> = {
    fontSize,
    lineHeight: kind === "title" ? 1.25 : 1.45,
    fontFamily: FONT,
    color:
      color(node.color, context) ??
      (kind === "title" ? context.palette.primary : kind === "caption" ? context.palette.secondary : context.palette.prose),
    fontWeight: node.weight != null ? WEIGHTS[String(node.weight)] ?? 400 : kind === "title" ? 600 : 400,
  };
  if (node.textAlign != null) style.textAlign = String(node.textAlign);
  if (node.italic) style.fontStyle = "italic";
  if (node.lineThrough) style.textDecoration = "line-through";
  if (node.width != null) style.width = node.width;
  if (node.truncate || node.maxLines != null) {
    style.lineClamp = Number(node.maxLines ?? 1);
  }
  return el("div", style, String(node.value ?? ""));
}

function badgeNode(node: WidgetNode, context: Context): SatoriNode {
  const tone = String(node.color ?? "secondary");
  const base =
    tone === "secondary"
      ? context.palette.secondary
      : (color(tone, context) ?? context.palette.secondary);
  const variant = String(node.variant ?? "soft");
  const size = BADGE_SIZES[String(node.size ?? "md")] ?? BADGE_SIZES.md;
  const style: Record<string, unknown> = {
    display: "flex",
    alignItems: "center",
    fontSize: size.fontSize,
    fontWeight: 500,
    fontFamily: FONT,
    padding: size.padding,
    borderRadius: node.pill === false ? 6 : 9999,
  };
  if (variant === "solid") {
    style.backgroundColor = base;
    style.color = "#ffffff";
  } else if (variant === "outline") {
    style.color = base;
    style.border = `1px solid ${withAlpha(base, 0.45)}`;
  } else {
    style.color = base;
    style.backgroundColor = withAlpha(base, 0.13);
  }
  return el("div", style, String(node.label ?? ""));
}

function iconNode(node: WidgetNode, context: Context): SatoriNode {
  const size = ICON_SIZES[String(node.size ?? "md")] ?? ICON_SIZES.md;
  const iconColor = color(node.color, context) ?? context.palette.secondary;
  const svg = iconSVG(String(node.name ?? "dot"), iconColor, context.palette.surface);
  return el("img", { width: size, height: size }, undefined, { src: svgDataURI(svg), width: size, height: size });
}

function statusBar(status: Record<string, unknown>, context: Context): SatoriNode {
  const parts: SatoriNode[] = [];
  if (typeof status.icon === "string") {
    parts.push(iconNode({ type: "Icon", name: status.icon, size: "sm" }, context));
  }
  parts.push(el("div", { fontSize: 12, color: context.palette.secondary, fontFamily: FONT }, String(status.text ?? "")));
  return el("div", {
    display: "flex", flexDirection: "row", alignItems: "center", gap: 6,
    padding: "8px 16px", backgroundColor: context.palette.surfaceSecondary,
    borderBottom: `1px solid ${context.palette.borderSubtle}`,
  }, parts);
}

function buttonVisual(node: WidgetNode, context: Context): SatoriNode {
  const isPrimary = node.style === "primary" || node.color === "primary";
  const size = BUTTON_SIZES[String(node.size ?? "md")] ?? BUTTON_SIZES.md;
  const accent =
    node.color != null && node.color !== "primary" && node.color !== "secondary"
      ? (color(node.color, context) ?? context.palette.accent)
      : context.palette.accent;
  const variant = String(node.variant ?? (isPrimary ? "solid" : ""));
  const style: Record<string, unknown> = {
    display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    fontSize: size.fontSize, fontWeight: 500, fontFamily: FONT, padding: size.padding,
    borderRadius: node.pill ? 9999 : 10,
  };
  let contentColor: string;
  if (isPrimary || variant === "solid") {
    style.backgroundColor = accent;
    contentColor = context.palette.accentContrast;
  } else if (variant === "soft") {
    style.backgroundColor = withAlpha(accent, 0.12);
    contentColor = accent;
  } else if (variant === "ghost") {
    contentColor = accent;
  } else if (variant === "outline") {
    style.border = `1px solid ${context.palette.borderDefault}`;
    contentColor = accent;
  } else {
    style.backgroundColor = context.palette.surface;
    style.border = `1px solid ${context.palette.borderDefault}`;
    contentColor = context.palette.primary;
  }
  style.color = contentColor;
  if (node.block) style.width = "100%";
  if (node.disabled) style.opacity = 0.5;
  const parts: SatoriNode[] = [];
  if (node.iconStart != null) {
    parts.push(el("img", { width: 14, height: 14 }, undefined, {
      src: svgDataURI(iconSVG(String(node.iconStart), contentColor, style.backgroundColor as string ?? context.palette.surface)),
      width: 14, height: 14,
    }));
  }
  if (node.label != null) parts.push(el("div", { display: "flex" }, String(node.label)));
  if (node.iconEnd != null) {
    parts.push(el("img", { width: 14, height: 14 }, undefined, {
      src: svgDataURI(iconSVG(String(node.iconEnd), contentColor, style.backgroundColor as string ?? context.palette.surface)),
      width: 14, height: 14,
    }));
  }
  return el("div", style, parts);
}

function controlVisual(text: string, context: Context, options: { block?: boolean; chevron?: boolean; muted?: boolean } = {}): SatoriNode {
  const parts: SatoriNode[] = [
    el("div", { display: "flex", color: options.muted ? context.palette.tertiary : context.palette.primary }, text),
  ];
  if (options.chevron) {
    parts.push(el("div", { display: "flex", flexGrow: 1 }, []));
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${context.palette.tertiary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg>`;
    parts.push(el("img", { width: 12, height: 12 }, undefined, { src: svgDataURI(chevron), width: 12, height: 12 }));
  }
  return el("div", {
    display: "flex", flexDirection: "row", alignItems: "center",
    fontSize: 13.5, fontFamily: FONT, padding: "6px 10px",
    backgroundColor: context.palette.surface,
    border: `1px solid ${context.palette.borderDefault}`,
    borderRadius: 10,
    width: options.block ? "100%" : undefined,
  }, parts);
}

function markdownNodes(source: string, context: Context): SatoriNode[] {
  const blocks: SatoriNode[] = [];
  const lines = source.split(/\r?\n/);
  let paragraph: string[] = [];

  // Satori trims each flex run's boundary whitespace, so plain-text segments
  // convert their edge spaces to NBSP to survive the split around styled spans.
  const keepEdges = (segment: string): string => segment.replace(/^ /, "\u00A0").replace(/ $/, "\u00A0");
  const inline = (text: string, base: Record<string, unknown>): SatoriNode => {
    const parts: SatoriNode[] = [];
    const pattern = /(\[[^\]]+\]\(https?:[^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > last) parts.push(el("div", { display: "flex" }, keepEdges(text.slice(last, match.index))));
      const token = match[0];
      if (token.startsWith("[")) {
        const link = /^\[([^\]]+)\]/.exec(token);
        parts.push(el("div", { display: "flex", color: context.palette.accent, textDecoration: "underline" }, link?.[1] ?? token));
      } else if (token.startsWith("**")) {
        parts.push(el("div", { display: "flex", fontWeight: 700 }, token.slice(2, -2)));
      } else if (token.startsWith("`")) {
        parts.push(el("div", {
          display: "flex", backgroundColor: context.palette.surfaceTertiary,
          borderRadius: 4, padding: "0px 4px", fontSize: 12.5,
        }, token.slice(1, -1)));
      } else {
        parts.push(el("div", { display: "flex", fontStyle: "italic" }, token.slice(1, -1)));
      }
      last = match.index + token.length;
    }
    if (last < text.length) parts.push(el("div", { display: "flex" }, keepEdges(text.slice(last))));
    return el("div", { ...base, display: "flex", flexDirection: "row", flexWrap: "wrap", alignItems: "baseline" }, parts);
  };

  const textStyle = { fontSize: 14, lineHeight: 1.5, color: context.palette.prose, fontFamily: FONT };
  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push(inline(paragraph.join(" "), { ...textStyle }));
      paragraph = [];
    }
  };

  for (const line of lines) {
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const ordered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      blocks.push(inline(heading[2], { ...textStyle, fontWeight: 700, fontSize: 15, marginTop: 4 }));
    } else if (bullet || ordered) {
      flushParagraph();
      const marker = bullet ? "•" : `${ordered![1]}.`;
      const content = bullet ? bullet[1] : ordered![2];
      blocks.push(el("div", { display: "flex", flexDirection: "row", gap: 6, marginLeft: 6 }, [
        el("div", { ...textStyle, display: "flex" }, marker),
        inline(content, { ...textStyle, flexGrow: 1 }),
      ]));
    } else if (line.trim() === "") {
      flushParagraph();
    } else {
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  return blocks;
}

function render(node: WidgetNode, context: Context): SatoriNode | null {
  if (!node || typeof node !== "object" || typeof node.type !== "string") return null;
  const type = node.type;

  switch (type) {
    case "Card": {
      const width = CARD_WIDTHS[String(node.size ?? "md")] ?? (node.size === "full" ? context.width : CARD_WIDTHS.md);
      const cardContext = { ...context, width };
      if (node.theme === "light" || node.theme === "dark") {
        cardContext.theme = node.theme;
        cardContext.palette = node.theme === "dark" ? DARK : LIGHT;
      }
      const parts: SatoriNode[] = [];
      if (node.status && typeof node.status === "object") {
        parts.push(statusBar(node.status as Record<string, unknown>, cardContext));
      }
      const bodyContext = { ...cardContext, width: innerWidth(cardContext, node, 16) };
      const bodyStyle: Record<string, unknown> = { display: "flex", flexDirection: "column", gap: 8, padding: 16 };
      applySpacingSides(bodyStyle, "padding", node.padding);
      parts.push(el("div", bodyStyle, renderChildren(node, bodyContext)));

      const confirm = node.confirm as { label?: string } | undefined;
      const cancel = node.cancel as { label?: string } | undefined;
      if (confirm || cancel) {
        const footer: SatoriNode[] = [];
        if (cancel) footer.push(buttonVisual({ type: "Button", label: cancel.label ?? "Cancel" }, cardContext));
        if (confirm) footer.push(buttonVisual({ type: "Button", label: confirm.label ?? "Confirm", style: "primary" }, cardContext));
        parts.push(el("div", {
          display: "flex", flexDirection: "row", justifyContent: "flex-end", gap: 8,
          padding: "12px 16px", backgroundColor: cardContext.palette.surfaceSecondary,
          borderTop: `1px solid ${cardContext.palette.borderSubtle}`,
        }, footer));
      }
      return el("div", {
        display: "flex", flexDirection: "column", width,
        backgroundColor: color(node.background, cardContext) ?? cardContext.palette.surface,
        border: borderCSS(node.border, cardContext) ?? `1px solid ${cardContext.palette.borderSubtle}`,
        borderRadius: 16,
        boxShadow: context.theme === "dark" ? "0px 1px 3px rgba(0,0,0,0.4)" : "0px 1px 3px rgba(0,0,0,0.07)",
        overflow: "hidden",
      }, parts);
    }

    case "ListView": {
      const width = context.width;
      const items = children(node);
      const limit = typeof node.limit === "number" ? node.limit : items.length;
      const shown = items.slice(0, limit);
      const parts: SatoriNode[] = [];
      if (node.status && typeof node.status === "object") {
        parts.push(statusBar(node.status as Record<string, unknown>, context));
      }
      const itemContext = { ...context, width: width - 32 };
      shown.forEach((item, index) => {
        const row = render(item, itemContext);
        if (!row) return;
        const rowStyle = (row as { props: Record<string, unknown> }).props.style as Record<string, unknown>;
        rowStyle.padding = "12px 16px";
        if (index < shown.length - 1) rowStyle.borderBottom = `1px solid ${context.palette.borderSubtle}`;
        parts.push(row);
      });
      if (items.length > shown.length) {
        parts.push(el("div", {
          display: "flex", justifyContent: "center", padding: "10px 16px",
          fontSize: 13, color: context.palette.accent, fontFamily: FONT,
          borderTop: `1px solid ${context.palette.borderSubtle}`,
        }, `Show ${items.length - shown.length} more`));
      }
      return el("div", {
        display: "flex", flexDirection: "column", width,
        backgroundColor: context.palette.surface,
        border: `1px solid ${context.palette.borderSubtle}`,
        borderRadius: 16, overflow: "hidden",
        boxShadow: context.theme === "dark" ? "0px 1px 3px rgba(0,0,0,0.4)" : "0px 1px 3px rgba(0,0,0,0.07)",
      }, parts);
    }

    case "ListViewItem": {
      const style: Record<string, unknown> = {
        display: "flex", flexDirection: "row",
        alignItems: node.align != null ? (ALIGN[String(node.align)] ?? "center") : "center",
      };
      if (node.gap != null) style.gap = spacing(node.gap);
      return el("div", style, renderChildren(node, context));
    }

    case "Basic": {
      const style = boxStyle(node, node.direction === "row" ? "row" : "column", context);
      if (style.gap == null) style.gap = 8;
      return el("div", { ...style, width: context.width }, renderChildren(node, context));
    }

    case "Box":
      return el("div", boxStyle(node, node.direction === "row" ? "row" : "column", context),
        renderChildren(node, context, node.align === "center" && node.justify === "center"));
    case "Row": {
      const style = boxStyle(node, "row", context);
      if (node.align == null) style.alignItems = "center";
      return el("div", style, renderChildren(node, context));
    }
    case "Col":
    case "Form":
      return el("div", boxStyle(node, node.direction === "row" ? "row" : "column", context), renderChildren(node, context));

    case "Text": {
      const editable = node.editable as Record<string, unknown> | false | undefined;
      if (editable && typeof editable === "object") {
        return controlVisual(String(node.value ?? editable.placeholder ?? ""), context, { muted: node.value == null });
      }
      return textNode(node, context, "text");
    }
    case "Title":
      return textNode(node, context, "title");
    case "Caption":
      return textNode(node, context, "caption");

    case "Markdown":
      return el("div", { display: "flex", flexDirection: "column", gap: 6 }, markdownNodes(String(node.value ?? ""), context));

    case "Badge":
      return badgeNode(node, context);
    case "Icon":
      return iconNode(node, context);

    case "Image": {
      const size = Number(node.size ?? node.width ?? 48) || 48;
      const height = Number(node.height ?? node.size ?? size) || size;
      const src = String(node.src ?? "");
      if (src.startsWith("data:")) {
        return el("img", { width: size, height, borderRadius: radius(node.radius) ?? 8 }, undefined, { src, width: size, height });
      }
      // External images can't be fetched in the browserless pipeline — placeholder.
      return el("div", {
        display: "flex", width: size, height, alignItems: "center", justifyContent: "center",
        backgroundColor: context.palette.surfaceTertiary, borderRadius: radius(node.radius) ?? 8,
      }, [el("img", { width: 20, height: 20 }, undefined, {
        src: svgDataURI(iconSVG("images", context.palette.tertiary, context.palette.surfaceTertiary)),
        width: 20, height: 20,
      })]);
    }

    case "Button":
      return buttonVisual(node, context);

    case "Divider": {
      const style: Record<string, unknown> = {
        display: "flex", height: Number(node.size ?? 1) || 1, width: "100%",
        backgroundColor: color(node.color, context) ?? context.palette.borderSubtle,
      };
      const gap = spacing(node.spacing);
      if (gap != null) {
        style.marginTop = gap;
        style.marginBottom = gap;
      }
      return el("div", style, []);
    }

    case "Spacer":
      return el("div", { display: "flex", flexGrow: 1, minWidth: Number(node.minSize ?? 4) || 4 }, []);

    case "Select":
      return controlVisual(
        String((node.defaultValue != null
          ? ((node.options as Array<Record<string, unknown>> | undefined)?.find((o) => o.value === node.defaultValue)?.label ?? node.defaultValue)
          : node.placeholder) ?? "Select…"),
        context,
        { block: Boolean(node.block), chevron: true, muted: node.defaultValue == null },
      );
    case "DatePicker":
      return controlVisual(String(node.defaultValue ?? node.placeholder ?? "Pick a date").slice(0, 10), context, {
        block: Boolean(node.block), muted: node.defaultValue == null,
      });
    case "Input":
      return controlVisual(String(node.defaultValue ?? node.placeholder ?? ""), context, { block: true, muted: node.defaultValue == null });
    case "Textarea":
      return el("div", {
        display: "flex", minHeight: 24 * Number(node.rows ?? 3),
        fontSize: 13.5, fontFamily: FONT, padding: "6px 10px",
        color: node.defaultValue != null ? context.palette.primary : context.palette.tertiary,
        backgroundColor: context.palette.surface,
        border: `1px solid ${context.palette.borderDefault}`, borderRadius: 10, width: "100%",
      }, String(node.defaultValue ?? node.placeholder ?? ""));

    case "Checkbox": {
      const checked = Boolean(node.defaultChecked);
      const box = checked
        ? el("img", { width: 15, height: 15 }, undefined, {
            src: svgDataURI(
              `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 15 15"><rect width="15" height="15" rx="3.5" fill="${context.palette.accent}"/><path d="M3.8 7.8l2.2 2.2 5-5.4" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            ), width: 15, height: 15,
          })
        : el("div", { display: "flex", width: 15, height: 15, border: `1.5px solid ${context.palette.borderStrong}`, borderRadius: 3.5 }, []);
      return el("div", { display: "flex", flexDirection: "row", alignItems: "center", gap: 8, fontSize: 13.5, fontFamily: FONT, color: context.palette.prose },
        [box, ...(node.label != null ? [el("div", { display: "flex" }, String(node.label))] : [])]);
    }

    case "RadioGroup": {
      const options = (node.options as Array<Record<string, unknown>> | undefined) ?? [];
      const rows = options.map((option) => {
        const selected = node.defaultValue != null && option.value === node.defaultValue;
        const circle = el("div", {
          display: "flex", width: 15, height: 15, borderRadius: 9999,
          border: selected ? `4.5px solid ${context.palette.accent}` : `1.5px solid ${context.palette.borderStrong}`,
        }, []);
        return el("div", { display: "flex", flexDirection: "row", alignItems: "center", gap: 8, fontSize: 13.5, fontFamily: FONT, color: context.palette.prose },
          [circle, el("div", { display: "flex" }, String(option.label ?? option.value ?? ""))]);
      });
      return el("div", { display: "flex", flexDirection: node.direction === "row" ? "row" : "column", gap: 8 }, rows);
    }

    case "Label":
      return el("div", {
        fontSize: TEXT_SIZES[String(node.size ?? "sm")] ?? 12.5, fontWeight: WEIGHTS[String(node.weight ?? "medium")] ?? 500,
        fontFamily: FONT, color: color(node.color, context) ?? context.palette.primary,
      }, String(node.value ?? ""));

    case "Transition": {
      const inner = children(node).map((child) => render(child, context)).filter(Boolean) as SatoriNode[];
      return el("div", { display: "flex", flexDirection: "column" }, inner);
    }

    case "Chart": {
      const chart = buildChartSVG(node, {
        gridColor: context.palette.borderSubtle,
        labelColor: context.palette.tertiary,
        fontFamily: FONT,
        textMode: "none",
      });
      if (!chart) return el("div", { display: "flex", color: context.palette.secondary, fontSize: 13 }, "No chart data");
      const width = Math.min(context.width, 560);
      const height = Math.round((chart.height / chart.width) * width);
      const ratio = width / chart.width;
      // Axis labels drawn by satori (text inside nested SVG images does not
      // rasterize in resvg-wasm), absolutely positioned over the plot.
      const labelStyle = { position: "absolute" as const, display: "flex", fontSize: 10, fontFamily: FONT, color: context.palette.tertiary };
      const overlays: SatoriNode[] = [
        el("img", { width, height }, undefined, { src: svgDataURI(chart.svg), width, height }),
        ...chart.yLabels.map((entry) =>
          el("div", { ...labelStyle, left: 0, top: entry.y * ratio - 6, width: entry.rightEdge * ratio, justifyContent: "flex-end" }, entry.text)),
        ...chart.xLabels.map((entry) =>
          el("div", { ...labelStyle, left: entry.x * ratio - 40, top: entry.baseline * ratio - 8, width: 80, justifyContent: "center" }, entry.text)),
      ];
      const parts: SatoriNode[] = [
        el("div", { display: "flex", position: "relative", width, height }, overlays),
      ];
      if (chart.legend.length > 0) {
        parts.push(el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
          chart.legend.map((entry) => el("div", { display: "flex", flexDirection: "row", alignItems: "center", gap: 5, fontSize: 12, fontFamily: FONT, color: context.palette.secondary }, [
            el("div", { display: "flex", width: 10, height: 10, borderRadius: 3, backgroundColor: entry.color }, []),
            el("div", { display: "flex" }, entry.label),
          ]))));
      }
      return el("div", { display: "flex", flexDirection: "column" }, parts);
    }

    case "Table": {
      const rows = children(node);
      const rendered = rows.map((row, rowIndex) => {
        const isHeader = Boolean(row.header);
        const cells = children(row).map((cell) => {
          const cellChildren = renderChildren(cell, context);
          const style: Record<string, unknown> = {
            display: "flex", flexDirection: "column", flexGrow: 1, flexBasis: 0,
            padding: "8px 10px",
            // Cells are flex columns: `align` is the horizontal (cross) axis,
            // `vAlign` the vertical (main) axis. Default start beats stretch,
            // which would balloon badges to the column width.
            alignItems: cell.align === "center" ? "center" : cell.align === "end" ? "flex-end" : "flex-start",
            justifyContent: cell.vAlign === "center" ? "center" : cell.vAlign === "end" ? "flex-end" : "flex-start",
          };
          if (cell.width != null) {
            style.width = cell.width;
            style.flexGrow = 0;
            style.flexBasis = "auto";
          }
          return el("div", style, cellChildren);
        });
        // flush first/last cells with surrounding content
        if (cells.length > 0) {
          ((cells[0] as { props: Record<string, unknown> }).props.style as Record<string, unknown>).paddingLeft = 0;
          ((cells[cells.length - 1] as { props: Record<string, unknown> }).props.style as Record<string, unknown>).paddingRight = 0;
        }
        const rowStyle: Record<string, unknown> = { display: "flex", flexDirection: "row", width: "100%" };
        if (rowIndex < rows.length - 1) rowStyle.borderBottom = `1px solid ${context.palette.borderSubtle}`;
        if (isHeader) rowStyle.color = context.palette.secondary;
        return el("div", rowStyle, cells);
      });
      return el("div", { display: "flex", flexDirection: "column", width: "100%", fontSize: 13.5, fontFamily: FONT }, rendered);
    }

    default: {
      if (node.children != null) {
        return el("div", { display: "flex", flexDirection: "column", gap: 8 }, renderChildren(node, context));
      }
      return null;
    }
  }
}

function renderChildren(node: WidgetNode, context: Context, centerFallback = false): SatoriNode[] {
  const rendered = children(node)
    .map((child) => render(child, context))
    .filter(Boolean) as SatoriNode[];
  if (centerFallback && rendered.length === 0) return [el("div", { display: "flex" }, [])];
  return rendered;
}

export interface SatoriTreeResult {
  tree: SatoriNode;
  width: number;
}

/** Page wrapper: widget centered-left on the theme page background with padding. */
export function widgetToSatoriTree(widget: WidgetNode, theme: "light" | "dark"): SatoriTreeResult {
  const palette = theme === "dark" ? DARK : LIGHT;
  const pagePadding = 16;
  const rootWidth =
    widget.type === "Card"
      ? (CARD_WIDTHS[String(widget.size ?? "md")] ?? CARD_WIDTHS.md)
      : widget.type === "ListView"
        ? 480
        : 480;
  const context: Context = { theme, palette, width: rootWidth };
  const rendered = render(widget, context) ?? el("div", { display: "flex" }, "Empty widget");
  const width = rootWidth + pagePadding * 2;
  const tree = el("div", {
    display: "flex", flexDirection: "column", width,
    padding: pagePadding, backgroundColor: palette.pageBg, fontFamily: FONT,
  }, [rendered]);
  return { tree, width };
}
