import { CHART_COLORS, CHART_COLOR_ORDER } from "./theme.js";

/**
 * Pure SVG builder for ChatKit Chart nodes, shared by the DOM renderer
 * (which passes CSS var() colors so the chart stays theme-reactive) and the
 * satori PNG renderer (which passes concrete colors).
 */

export interface ChartSVGOptions {
  gridColor: string;
  labelColor: string;
  fontFamily: string;
  resolveSeriesColor?: (token: string) => string | undefined;
  /** "none" omits <text> elements (positions still reported) for renderers
   * that draw labels themselves — nested-SVG text doesn't rasterize in resvg. */
  textMode?: "svg" | "none";
}

export interface ChartSVGResult {
  svg: string;
  width: number;
  height: number;
  legend: Array<{ label: string; color: string }>;
  yLabels: Array<{ y: number; text: string; rightEdge: number }>;
  xLabels: Array<{ x: number; text: string; baseline: number }>;
}

function escapeXML(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildChartSVG(node: Record<string, unknown>, options: ChartSVGOptions): ChartSVGResult | null {
  const data = (node.data as Array<Record<string, unknown>> | undefined) ?? [];
  const series = (node.series as Array<Record<string, unknown>> | undefined) ?? [];
  const xAxis = node.xAxis;
  const xKey = typeof xAxis === "string" ? xAxis : String((xAxis as Record<string, unknown>)?.dataKey ?? "");
  if (data.length === 0 || series.length === 0) return null;

  const width = 480;
  const height = typeof node.height === "number" ? Math.max(120, Math.min(400, node.height)) : 220;
  const pad = { top: 12, right: 12, bottom: 28, left: node.showYAxis === false ? 12 : 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  let max = 0;
  for (const row of data) {
    let stackSum = 0;
    for (const s of series) {
      const v = Number(row[String(s.dataKey)] ?? 0);
      if (s.stack != null) stackSum += v;
      else max = Math.max(max, v);
    }
    max = Math.max(max, stackSum);
  }
  if (max === 0) max = 1;
  const rawMax = max * 1.05;
  const exponent = Math.floor(Math.log10(rawMax));
  const fraction = rawMax / 10 ** exponent;
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  const niceMax = niceFraction * 10 ** exponent;

  const colorFor = (s: Record<string, unknown>, index: number): string => {
    const token = String(s.color ?? CHART_COLOR_ORDER[index % CHART_COLOR_ORDER.length]);
    return CHART_COLORS[token] ?? options.resolveSeriesColor?.(token) ?? token;
  };

  const xPos = (index: number) => pad.left + (plotW * (index + 0.5)) / data.length;
  const yPos = (value: number) => pad.top + plotH * (1 - value / niceMax);

  const label = `fill="${options.labelColor}" font-size="10" font-family="${escapeXML(options.fontFamily)}"`;
  const emitText = options.textMode !== "none";
  const yLabels: ChartSVGResult["yLabels"] = [];
  const xLabels: ChartSVGResult["xLabels"] = [];
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`;

  const ticks = 4;
  for (let t = 0; t <= ticks; t += 1) {
    const value = (niceMax * t) / ticks;
    const y = yPos(value);
    svg += `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="${options.gridColor}" stroke-width="1"/>`;
    if (node.showYAxis !== false) {
      const text = value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(Math.round(value));
      yLabels.push({ y, text, rightEdge: pad.left - 6 });
      if (emitText) svg += `<text x="${pad.left - 6}" y="${y + 4}" text-anchor="end" ${label}>${text}</text>`;
    }
  }

  const barSeries = series.filter((s) => s.type === "bar");
  const stackOffsets = new Map<number, number>();
  for (const [seriesIndex, s] of series.entries()) {
    const color = colorFor(s, seriesIndex);
    const key = String(s.dataKey);
    if (s.type === "bar") {
      const groupWidth = (plotW / data.length) * 0.7;
      const plainBars = barSeries.filter((b) => b.stack == null);
      const barWidth = Math.max(4, groupWidth / Math.max(1, plainBars.length || 1));
      for (const [rowIndex, row] of data.entries()) {
        const value = Number(row[key] ?? 0);
        const offset = s.stack != null ? (stackOffsets.get(rowIndex) ?? 0) : 0;
        const y0 = yPos(offset);
        const y1 = yPos(offset + value);
        const barIndex = s.stack != null ? 0 : plainBars.indexOf(s);
        const x = xPos(rowIndex) - groupWidth / 2 + barIndex * barWidth;
        svg += `<rect x="${x}" y="${y1}" width="${barWidth - 2}" height="${Math.max(0, y0 - y1)}" rx="2" fill="${color}"/>`;
        if (s.stack != null) stackOffsets.set(rowIndex, offset + value);
      }
    } else {
      const points = data.map((row, rowIndex) => `${xPos(rowIndex)},${yPos(Number(row[key] ?? 0))}`);
      if (s.type === "area") {
        const areaPath = `M${pad.left + (plotW * 0.5) / data.length},${yPos(0)} L${points.join(" L")} L${xPos(data.length - 1)},${yPos(0)} Z`;
        svg += `<path d="${areaPath}" fill="${color}" opacity="0.15"/>`;
      }
      svg += `<polyline points="${points.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
  }

  const labelMap = typeof xAxis === "object" && xAxis !== null
    ? ((xAxis as Record<string, unknown>).labels as Record<string, string> | undefined)
    : undefined;
  const hideX = typeof xAxis === "object" && xAxis !== null && (xAxis as Record<string, unknown>).hide === true;
  if (!hideX) {
    const step = Math.ceil(data.length / 8);
    for (let index = 0; index < data.length; index += step) {
      const raw = String(data[index][xKey] ?? "");
      const text = labelMap?.[raw] ?? raw;
      xLabels.push({ x: xPos(index), text, baseline: height - 8 });
      if (emitText) svg += `<text x="${xPos(index)}" y="${height - 8}" text-anchor="middle" ${label}>${escapeXML(text)}</text>`;
    }
  }
  svg += "</svg>";

  const legend = node.showLegend
    ? series.map((s, index) => ({ label: String(s.label ?? s.dataKey), color: colorFor(s, index) }))
    : [];
  return { svg, width, height, legend, yLabels, xLabels };
}
