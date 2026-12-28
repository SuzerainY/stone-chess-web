import type { BarChart, LineChart, SeriesKind } from "./paper";

export type Tick = { readonly at: number; readonly text: string };

export type Scale = { readonly low: number; readonly high: number; readonly ticks: readonly number[] };

const steps = [1, 2, 2.5, 5, 10] as const;
const tickTarget = 5;

function niceStep(span: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(span / tickTarget));
  return (steps.find((step) => step * magnitude * tickTarget >= span) ?? 10) * magnitude;
}

export function niceScale(low: number, high: number): Scale {
  const from = Math.min(0, low);
  const to = Math.max(0, high);
  const step = niceStep(to - from || 1);
  const start = Math.floor(from / step) * step;
  const end = Math.ceil(to / step) * step;
  const count = Math.round((end - start) / step);
  const ticks = Array.from({ length: count + 1 }, (_, index) => Number((start + index * step).toPrecision(12)));
  return { low: start, high: end, ticks };
}

function project(scale: Scale, from: number, to: number) {
  return (value: number) => from + ((value - scale.low) / (scale.high - scale.low)) * (to - from);
}

export const tickText = (value: number) => String(Number(value.toPrecision(6)));

export type BarRow = {
  readonly label: string;
  readonly valueText: string;
  readonly y: number;
  readonly x: number;
  readonly width: number;
  readonly whisker: { readonly x1: number; readonly x2: number } | undefined;
};

export type BarLayout = {
  readonly width: number;
  readonly height: number;
  readonly plot: { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };
  readonly rowHeight: number;
  readonly zero: number;
  readonly rows: readonly BarRow[];
  readonly ticks: readonly Tick[];
};

const barWidth = 640;
const barLabelWidth = 150;
const barRowHeight = 28;
const axisHeight = 28;
const valueRoom = 64;

export function barLayout(chart: BarChart): BarLayout {
  const values = chart.bars.flatMap((bar) => [bar.value, ...(bar.interval ?? [])]);
  const scale = niceScale(Math.min(...values), Math.max(...values));
  const plot = { left: barLabelWidth, right: barWidth - valueRoom, top: 0, bottom: chart.bars.length * barRowHeight };
  const x = project(scale, plot.left, plot.right);
  const zero = x(0);
  const rows = chart.bars.map((bar, index) => ({
    label: bar.label,
    valueText: `${tickText(bar.value)}${chart.unit}`,
    y: index * barRowHeight,
    x: Math.min(zero, x(bar.value)),
    width: Math.abs(x(bar.value) - zero),
    whisker: bar.interval === undefined ? undefined : { x1: x(bar.interval[0]), x2: x(bar.interval[1]) },
  }));
  const ticks = scale.ticks.map((tick) => ({ at: x(tick), text: `${tickText(tick)}${chart.unit}` }));
  return { width: barWidth, height: plot.bottom + axisHeight, plot, rowHeight: barRowHeight, zero, rows, ticks };
}

export type LinePath = { readonly label: string; readonly kind: SeriesKind; readonly d: string };

export type LineLayout = {
  readonly width: number;
  readonly height: number;
  readonly plot: { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };
  readonly paths: readonly LinePath[];
  readonly xTicks: readonly Tick[];
  readonly yTicks: readonly Tick[];
};

const lineSize = { width: 640, height: 360 } as const;
const lineMargin = { left: 64, right: 16, top: 12, bottom: 48 } as const;

const coordinate = (value: number) => Number(value.toFixed(2));

export function lineLayout(chart: LineChart): LineLayout {
  const points = chart.series.flatMap((series) => series.points);
  const xScale = niceScale(Math.min(...points.map(([px]) => px)), Math.max(...points.map(([px]) => px)));
  const yScale = niceScale(Math.min(...points.map(([, py]) => py)), Math.max(...points.map(([, py]) => py)));
  const plot = {
    left: lineMargin.left,
    right: lineSize.width - lineMargin.right,
    top: lineMargin.top,
    bottom: lineSize.height - lineMargin.bottom,
  };
  const x = project(xScale, plot.left, plot.right);
  const y = project(yScale, plot.bottom, plot.top);
  const paths = chart.series.map((series) => ({
    label: series.label,
    kind: series.kind,
    d: series.points
      .map(([px, py], index) => `${index === 0 ? "M" : "L"}${coordinate(x(px))} ${coordinate(y(py))}`)
      .join(" "),
  }));
  return {
    ...lineSize,
    plot,
    paths,
    xTicks: xScale.ticks.map((tick) => ({ at: x(tick), text: `${tickText(tick)}${chart.unit}` })),
    yTicks: yScale.ticks.map((tick) => ({ at: y(tick), text: `${tickText(tick)}${chart.unit}` })),
  };
}
