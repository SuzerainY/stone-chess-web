import { describe, expect, test } from "vitest";

import { barLayout, lineLayout, niceScale } from "./charts";

describe("niceScale", () => {
  test.each([
    [0, 13.1, { low: 0, high: 15, ticks: [0, 5, 10, 15] }],
    [0, 100, { low: 0, high: 100, ticks: [0, 20, 40, 60, 80, 100] }],
    [-3, 7, { low: -4, high: 8, ticks: [-4, -2, 0, 2, 4, 6, 8] }],
    [0.2, 0.9, { low: 0, high: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }],
  ])("from %f to %f starts at zero or below and ends on a round step", (low, high, scale) => {
    expect(niceScale(low, high)).toEqual(scale);
  });
});

describe("barLayout", () => {
  const layout = barLayout({
    kind: "bars",
    valueLabel: "Gain",
    unit: "%",
    bars: [
      { label: "few", value: 4, interval: [3, 5] },
      { label: "many", value: 2 },
      { label: "lost", value: -1 },
    ],
  });
  const [few, many, lost] = layout.rows;

  test("draws each bar from zero, in proportion to its value", () => {
    expect(few?.width).toBeCloseTo(2 * (many?.width ?? 0));
    expect(few?.x).toBe(layout.zero);
    expect((lost?.x ?? 0) + (lost?.width ?? 0)).toBeCloseTo(layout.zero);
  });

  test("puts an interval's whisker around its bar's end", () => {
    expect(few?.whisker?.x1).toBeLessThan((few?.x ?? 0) + (few?.width ?? 0));
    expect(few?.whisker?.x2).toBeGreaterThan((few?.x ?? 0) + (few?.width ?? 0));
    expect(many?.whisker).toBeUndefined();
  });

  test("labels each bar with its value and unit, one row each", () => {
    expect(layout.rows.map((row) => [row.valueText, row.y])).toEqual([
      ["4%", 0],
      ["2%", layout.rowHeight],
      ["-1%", 2 * layout.rowHeight],
    ]);
  });
});

describe("lineLayout", () => {
  const layout = lineLayout({
    kind: "lines",
    xLabel: "Positions",
    yLabel: "Gain",
    unit: "%",
    series: [
      { label: "Measured", kind: "measured", points: [[0, 0], [10, 63], [100, 100]] },
      { label: "Null model", kind: "reference", points: [[0, 0], [100, 100]] },
    ],
  });

  test("draws every series on one scale, from the plot's bottom left corner", () => {
    const start = `M${layout.plot.left} ${layout.plot.bottom}`;
    expect(layout.paths.map((path) => path.d.startsWith(start))).toEqual([true, true]);
    expect(layout.paths[1]?.d).toBe(`${start} L${layout.plot.right} ${layout.plot.top}`);
  });

  test("keeps each series' kind for its stroke", () => {
    expect(layout.paths.map((path) => path.kind)).toEqual(["measured", "reference"]);
  });
});
