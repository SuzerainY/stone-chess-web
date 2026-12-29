import { barLayout, lineLayout, tickText } from "@/archive/charts";
import type { BarChart, Chart, Interval, LineChart, SeriesKind } from "@/archive/paper";

const axisText = "fill-muted-foreground text-[11px]";
const seriesStroke: Readonly<Record<SeriesKind, string>> = {
  measured: "stroke-foreground",
  reference: "stroke-muted-foreground",
};
const seriesFill: Readonly<Record<SeriesKind, string>> = {
  measured: "fill-foreground",
  reference: "fill-muted-foreground",
};
const seriesDash: Readonly<Record<SeriesKind, string | undefined>> = { measured: undefined, reference: "6 4" };

function BarChartView({ chart, title }: { chart: BarChart; title: string }) {
  const layout = barLayout(chart);
  const { plot } = layout;
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={title} className="w-full">
      <title>{title}</title>
      {layout.ticks.map((tick) => (
        <g key={tick.text}>
          <line x1={tick.at} x2={tick.at} y1={plot.top} y2={plot.bottom} className="stroke-border" />
          <text x={tick.at} y={plot.bottom + 18} textAnchor="middle" className={axisText}>
            {tick.text}
          </text>
        </g>
      ))}
      {layout.rows.map((row) => (
        <g key={row.label}>
          <text x={plot.left - 8} y={row.y + layout.rowHeight / 2 + 4} textAnchor="end" className="fill-foreground text-xs">
            {row.label}
          </text>
          <rect x={row.x} y={row.y + 6} width={row.width} height={layout.rowHeight - 12} className="fill-foreground/70" />
          {row.whisker === undefined ? null : (
            <line
              x1={row.whisker.x1}
              x2={row.whisker.x2}
              y1={row.y + layout.rowHeight / 2}
              y2={row.y + layout.rowHeight / 2}
              className="stroke-foreground"
              strokeWidth={1.5}
            />
          )}
          <text x={plot.right + 6} y={row.y + layout.rowHeight / 2 + 4} className={`${axisText} tabular-nums`}>
            {row.valueText}
          </text>
        </g>
      ))}
      <line x1={layout.zero} x2={layout.zero} y1={plot.top} y2={plot.bottom} className="stroke-foreground" />
      {layout.reference === undefined ? null : (
        <g>
          <line
            x1={layout.reference.x}
            x2={layout.reference.x}
            y1={plot.top}
            y2={plot.bottom}
            strokeWidth={1.5}
            strokeDasharray={seriesDash.reference}
            className={seriesStroke.reference}
          />
          <text x={layout.reference.x} y={plot.bottom + 18} textAnchor="middle" className={axisText}>
            {layout.reference.label}
          </text>
        </g>
      )}
    </svg>
  );
}

function LineChartView({ chart, title }: { chart: LineChart; title: string }) {
  const layout = lineLayout(chart);
  const { plot } = layout;
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={title} className="w-full">
      <title>{title}</title>
      {layout.yTicks.map((tick) => (
        <g key={`y${tick.text}`}>
          <line x1={plot.left} x2={plot.right} y1={tick.at} y2={tick.at} className="stroke-border" />
          <text x={plot.left - 8} y={tick.at + 4} textAnchor="end" className={axisText}>
            {tick.text}
          </text>
        </g>
      ))}
      {layout.xTicks.map((tick) => (
        <text key={`x${tick.text}`} x={tick.at} y={plot.bottom + 18} textAnchor="middle" className={axisText}>
          {tick.text}
        </text>
      ))}
      <text x={(plot.left + plot.right) / 2} y={layout.height - 6} textAnchor="middle" className={axisText}>
        {chart.xLabel}
      </text>
      <text
        x={14}
        y={(plot.top + plot.bottom) / 2}
        textAnchor="middle"
        transform={`rotate(-90 14 ${(plot.top + plot.bottom) / 2})`}
        className={axisText}
      >
        {chart.yLabel}
      </text>
      {layout.paths.map((path) => (
        <g key={path.label}>
          <path
            d={path.d}
            fill="none"
            strokeWidth={2}
            strokeDasharray={seriesDash[path.kind]}
            className={seriesStroke[path.kind]}
          />
          {path.whiskers.map((whisker) => (
            <line
              key={whisker.x}
              x1={whisker.x}
              x2={whisker.x}
              y1={whisker.y1}
              y2={whisker.y2}
              strokeWidth={1.5}
              className={seriesStroke[path.kind]}
            />
          ))}
          {path.dots.map((dot) => (
            <circle key={dot.x} cx={dot.x} cy={dot.y} r={3} className={seriesFill[path.kind]} />
          ))}
          <text x={path.end.x} y={path.end.y + 4} className="fill-foreground text-[11px]">
            {path.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Legend({ chart }: { chart: LineChart }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
      {chart.series.map((series) => (
        <li key={series.label} className="flex items-center gap-2">
          <svg aria-hidden width="24" height="8" viewBox="0 0 24 8">
            <line
              x1="0"
              x2="24"
              y1="4"
              y2="4"
              strokeWidth={2}
              strokeDasharray={seriesDash[series.kind]}
              className={seriesStroke[series.kind]}
            />
          </svg>
          {series.label}
        </li>
      ))}
    </ul>
  );
}

const withUnit = (value: number, unit: string) => `${tickText(value)}${unit}`;

const intervalText = (interval: Interval | undefined, unit: string) =>
  interval === undefined ? "" : interval.map((end) => withUnit(end, unit)).join(" to ");

function barRows(chart: BarChart): string[][] {
  const bars = chart.bars.map((bar) => [bar.label, withUnit(bar.value, chart.unit), intervalText(bar.interval, chart.unit)]);
  const reference = chart.reference === undefined ? [] : [[chart.reference.label, withUnit(chart.reference.value, chart.unit), ""]];
  return [...bars, ...reference];
}

function lineRows(chart: LineChart): string[][] {
  return chart.series.flatMap((series) =>
    series.points.map(([x, y, interval]) => [
      series.label,
      withUnit(x, chart.unit),
      withUnit(y, chart.unit),
      intervalText(interval, chart.unit),
    ]),
  );
}

function NumbersTable({ chart }: { chart: Chart }) {
  const rows = chart.kind === "bars" ? barRows(chart) : lineRows(chart);
  return (
    <table className="mt-2 w-full text-left text-xs tabular-nums">
      <tbody>
        {rows.map((cells) => (
          <tr key={cells.join("|")} className="border-t">
            {cells.map((cell, index) => (
              <td key={index} className="py-1 pr-4">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ChartView({ chart, title, numbersLabel }: { chart: Chart; title: string; numbersLabel: string }) {
  return (
    <>
      {chart.kind === "bars" ? (
        <BarChartView chart={chart} title={title} />
      ) : (
        <>
          <LineChartView chart={chart} title={title} />
          <Legend chart={chart} />
        </>
      )}
      <details className="mt-2 text-sm print:hidden">
        <summary className="cursor-pointer text-muted-foreground">{numbersLabel}</summary>
        <NumbersTable chart={chart} />
      </details>
    </>
  );
}
