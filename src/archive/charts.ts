import type { BarChart, LineChart, Point, SeriesKind } from "./paper";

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
  readonly reference: { readonly x: number; readonly label: string } | undefined;
  readonly rows: readonly BarRow[];
  readonly ticks: readonly Tick[];
};

const barWidth = 640;
const barLabelWidth = 150;
const barRowHeight = 28;
const axisHeight = 44;
const valueRoom = 64;

export function barLayout(chart: BarChart): BarLayout {
  const references = chart.reference === undefined ? [] : [chart.reference.value];
  const values = [...chart.bars.flatMap((bar) => [bar.value, ...(bar.interval ?? [])]), ...references];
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
  const reference = chart.reference === undefined ? undefined : { x: x(chart.reference.value), label: chart.reference.label };
  return { width: barWidth, height: plot.bottom + axisHeight, plot, rowHeight: barRowHeight, zero, reference, rows, ticks };
}

export type Whisker = { readonly x: number; readonly y1: number; readonly y2: number };

export type LinePath = {
  readonly label: string;
  readonly kind: SeriesKind;
  readonly d: string;
  readonly dots: readonly { readonly x: number; readonly y: number }[];
  readonly whiskers: readonly Whisker[];
  readonly end: { readonly x: number; readonly y: number };
};

export type LineLayout = {
  readonly width: number;
  readonly height: number;
  readonly plot: { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };
  readonly paths: readonly LinePath[];
  readonly xTicks: readonly Tick[];
  readonly yTicks: readonly Tick[];
};

const lineSize = { width: 640, height: 360 } as const;
const lineMargin = { left: 64, right: 168, top: 12, bottom: 48 } as const;
const endLabelGap = 6;
export const endLabelSpacing = 13;

export function spreadLabels(ys: readonly number[]): readonly number[] {
  const order = ys.map((y, index) => ({ y, index })).toSorted((a, b) => a.y - b.y);
  const placed = new Map<number, number>();
  let floor = Number.NEGATIVE_INFINITY;
  for (const { y, index } of order) {
    floor = Math.max(y, floor + endLabelSpacing);
    placed.set(index, floor);
  }
  return ys.map((y, index) => placed.get(index) ?? y);
}

const coordinate = (value: number) => Number(value.toFixed(2));

const pointYs = ([, py, interval]: Point) => [py, ...(interval ?? [])];

export function lineLayout(chart: LineChart): LineLayout {
  const points = chart.series.flatMap((series) => series.points);
  const xs = points.map(([px]) => px);
  const ys = points.flatMap(pointYs);
  const xScale = niceScale(Math.min(...xs), Math.max(...xs));
  const yScale = niceScale(Math.min(...ys), Math.max(...ys));
  const plot = {
    left: lineMargin.left,
    right: lineSize.width - lineMargin.right,
    top: lineMargin.top,
    bottom: lineSize.height - lineMargin.bottom,
  };
  const x = project(xScale, plot.left, plot.right);
  const y = project(yScale, plot.bottom, plot.top);
  const paths = chart.series.map((series) => {
    const last = series.points.at(-1) ?? series.points[0];
    return {
      label: series.label,
      kind: series.kind,
      d: series.points
        .map(([px, py], index) => `${index === 0 ? "M" : "L"}${coordinate(x(px))} ${coordinate(y(py))}`)
        .join(" "),
      dots: series.points.map(([px, py]) => ({ x: x(px), y: y(py) })),
      whiskers: series.points.flatMap(([px, , interval]) =>
        interval === undefined ? [] : [{ x: x(px), y1: y(interval[0]), y2: y(interval[1]) }],
      ),
      end: { x: x(last[0]) + endLabelGap, y: y(last[1]) },
    };
  });
  const endYs = spreadLabels(paths.map((path) => path.end.y));
  return {
    ...lineSize,
    plot,
    paths: paths.map((path, index) => ({ ...path, end: { ...path.end, y: endYs[index] ?? path.end.y } })),
    xTicks: xScale.ticks.map((tick) => ({ at: x(tick), text: `${tickText(tick)}${chart.unit}` })),
    yTicks: yScale.ticks.map((tick) => ({ at: y(tick), text: `${tickText(tick)}${chart.unit}` })),
  };
}
