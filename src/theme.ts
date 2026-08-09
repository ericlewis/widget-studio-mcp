/**
 * Shared design tokens for both renderers: the browser renderer (CSS
 * variables, theme-reactive) and the satori PNG renderer (concrete values).
 * Values mirror src/web/styles.css exactly.
 */

export const HUES: Record<string, number> = {
  red: 4, orange: 25, amber: 38, yellow: 46, lime: 84, green: 140, emerald: 158,
  teal: 174, cyan: 190, sky: 202, blue: 220, indigo: 236, violet: 258, purple: 270,
  fuchsia: 290, pink: 330, rose: 350,
};
export const GRAYS: Record<string, number> = { gray: 220, slate: 215, zinc: 240, neutral: 0, stone: 25 };
export const SHADE_LIGHTNESS: Record<string, number> = {
  "50": 97, "100": 94, "200": 88, "300": 79, "400": 66, "500": 55,
  "600": 47, "700": 39, "800": 30, "900": 22, "950": 14,
};

export function paletteColor(value: string): string | undefined {
  const match = /^([a-z]+)-(\d{2,3})$/.exec(value);
  if (!match) return undefined;
  const [, hue, shade] = match;
  const lightness = SHADE_LIGHTNESS[shade];
  if (lightness === undefined) return undefined;
  if (GRAYS[hue] !== undefined) return `hsl(${GRAYS[hue]}, ${hue === "neutral" ? 0 : 8}%, ${lightness}%)`;
  if (HUES[hue] !== undefined) {
    const saturation = lightness > 85 ? 80 : lightness > 60 ? 88 : 72;
    return `hsl(${HUES[hue]}, ${saturation}%, ${lightness}%)`;
  }
  return undefined;
}

export interface Palette {
  pageBg: string;
  surface: string;
  surfaceSecondary: string;
  surfaceTertiary: string;
  surfaceElevated: string;
  surfaceElevatedSecondary: string;
  prose: string;
  primary: string;
  emphasis: string;
  secondary: string;
  tertiary: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  discovery: string;
  borderDefault: string;
  borderSubtle: string;
  borderStrong: string;
  accent: string;
  accentContrast: string;
}

export const LIGHT: Palette = {
  pageBg: "#f3f4f6",
  surface: "#ffffff",
  surfaceSecondary: "#f6f7f8",
  surfaceTertiary: "#eef0f2",
  surfaceElevated: "#ffffff",
  surfaceElevatedSecondary: "#f6f7f8",
  prose: "#242628",
  primary: "#1a1c1e",
  emphasis: "#000000",
  secondary: "#5d6570",
  tertiary: "#8e939c",
  success: "#0f8a43",
  warning: "#b25e08",
  danger: "#d0342c",
  info: "#0f6dd8",
  discovery: "#7048c9",
  borderDefault: "rgba(0,0,0,0.12)",
  borderSubtle: "rgba(0,0,0,0.07)",
  borderStrong: "rgba(0,0,0,0.24)",
  accent: "#0f6dd8",
  accentContrast: "#ffffff",
};

export const DARK: Palette = {
  pageBg: "#111318",
  surface: "#1c1e24",
  surfaceSecondary: "#24262d",
  surfaceTertiary: "#2b2e36",
  surfaceElevated: "#262932",
  surfaceElevatedSecondary: "#2e323c",
  prose: "#e8eaed",
  primary: "#f2f3f5",
  emphasis: "#ffffff",
  secondary: "#a5abb5",
  tertiary: "#767d88",
  success: "#3ecf6f",
  warning: "#f5a623",
  danger: "#ff6b60",
  info: "#58a6ff",
  discovery: "#a98cf0",
  borderDefault: "rgba(255,255,255,0.14)",
  borderSubtle: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.28)",
  accent: "#4f8ff7",
  accentContrast: "#ffffff",
};

const TOKEN_KEYS: Record<string, keyof Palette> = {
  prose: "prose", primary: "primary", emphasis: "emphasis", secondary: "secondary",
  tertiary: "tertiary", success: "success", warning: "warning", danger: "danger",
  info: "info", discovery: "discovery", surface: "surface",
  "surface-secondary": "surfaceSecondary", "surface-tertiary": "surfaceTertiary",
  "surface-elevated": "surfaceElevated", "surface-elevated-secondary": "surfaceElevatedSecondary",
  default: "borderDefault", subtle: "borderSubtle", strong: "borderStrong",
};

/** Resolve any ChatKit color value to a concrete CSS color for a theme. */
export function resolveColorConcrete(value: unknown, palette: Palette, theme: "light" | "dark"): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "object") {
    const themed = value as { light?: string; dark?: string };
    const pick = theme === "dark" ? (themed.dark ?? themed.light) : (themed.light ?? themed.dark);
    return resolveColorConcrete(pick, palette, theme);
  }
  if (typeof value !== "string") return undefined;
  const token = TOKEN_KEYS[value];
  if (token) return palette[token];
  if (value === "white") return "#ffffff";
  if (value === "black") return "#000000";
  return paletteColor(value) ?? value;
}

/** Mix a resolved color with transparency (for soft badge/button backgrounds). */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  const hsl = /^hsl\((.+)\)$/.exec(color);
  if (hsl) return `hsla(${hsl[1]}, ${alpha})`;
  const rgba = /^rgba?\(([^)]+)\)$/.exec(color);
  if (rgba) {
    const parts = rgba[1].split(",").slice(0, 3).join(",");
    return `rgba(${parts},${alpha})`;
  }
  return color;
}

export const RADII: Record<string, number> = {
  "2xs": 2, xs: 4, sm: 6, md: 8, lg: 12, xl: 16, "2xl": 20, "3xl": 24, "4xl": 28,
  full: 9999, none: 0,
};

export const CHART_COLORS: Record<string, string> = {
  blue: "hsl(220, 85%, 58%)", purple: "hsl(270, 70%, 60%)", orange: "hsl(25, 90%, 55%)",
  green: "hsl(145, 60%, 42%)", red: "hsl(4, 80%, 56%)", yellow: "hsl(45, 90%, 50%)", pink: "hsl(330, 75%, 58%)",
};
export const CHART_COLOR_ORDER = ["blue", "purple", "orange", "green", "red", "yellow", "pink"];
