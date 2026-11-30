/** Bridges the CSS design tokens into ECharts, which needs concrete colors. */

const cache = new Map<string, string>();
let ctx: CanvasRenderingContext2D | null = null;

/** Resolve a CSS custom property (possibly oklch) to an rgb() string. */
export function token(name: string): string {
  const hit = cache.get(name);
  if (hit) return hit;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  if (!ctx) ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  let out = raw || "#000";
  if (ctx && raw) {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = raw;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    out = `rgb(${r}, ${g}, ${b})`;
  }
  cache.set(name, out);
  return out;
}

export const seriesColor = (i: number) => token(`chart-${(i % 5) + 1}`);

export function withAlpha(rgb: string, a: number): string {
  return rgb.replace(/^rgb\((.*)\)$/, `rgba($1, ${a})`);
}

const FONT = "Inter, system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Shared look for cartesian charts. */
export function baseOption() {
  const muted = token("muted-foreground");
  const border = token("border");
  return {
    animationDuration: 400,
    textStyle: { fontFamily: FONT, color: muted },
    grid: { left: 8, right: 16, top: 28, bottom: 8, containLabel: true },
    tooltip: {
      trigger: "axis",
      backgroundColor: token("card"),
      borderColor: border,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: token("foreground"), fontFamily: FONT, fontSize: 12 },
      axisPointer: { lineStyle: { color: border } },
    },
    legend: {
      top: 0,
      left: 0,
      icon: "roundRect",
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: muted, fontSize: 12 },
    },
    xAxis: {
      type: "time",
      axisLine: { lineStyle: { color: border } },
      axisTick: { show: false },
      axisLabel: { color: muted, fontFamily: MONO, fontSize: 11, hideOverlap: true },
      splitLine: { show: false },
    },
    yAxis: {
      type: "value",
      scale: true,
      axisLabel: { color: muted, fontFamily: MONO, fontSize: 11 },
      splitLine: { lineStyle: { color: border, type: "dashed" } },
    },
  };
}

export const MONO_FONT = MONO;
