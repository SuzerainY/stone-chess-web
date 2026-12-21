import { describe, expect, test } from "vitest";

import {
  confirmationProblem,
  confirmationVerdict,
  crossing,
  fitLine,
  fitReport,
  fitText,
  formatPoints,
  lastOpening,
  matchPoint,
  mixedPoints,
  parseNodeList,
  parsePoints,
  pointProblem,
  pointText,
  predictedDelta,
  sharesOpenings,
  slopeInterval,
  type BracketPoint,
  type Line,
} from "./bracket";
import { eloEstimate, type MatchScore } from "./drift";

const z = 1.959964;

function point(nodes: number, delta: number, error = 10, fields: Partial<BracketPoint> = {}): BracketPoint {
  return {
    level: "club",
    nodes,
    referenceNodes: 400,
    firstOpening: 1,
    games: 1200,
    wins: 500,
    draws: 200,
    losses: 500,
    delta,
    low: delta - z * error,
    high: delta + z * error,
    ...fields,
  };
}

function onLine(nodes: number): BracketPoint {
  return point(nodes, 120 * Math.log2(nodes / 250));
}

function line(points: readonly BracketPoint[]): Line {
  const fit = fitLine(points);
  if (fit.kind === "none") {
    throw new Error(fit.reason);
  }
  return fit;
}

const bracket = [onLine(200), onLine(250), onLine(320)];

describe("parseNodeList", () => {
  test.each([
    ["217,260,320", [217, 260, 320]],
    ["4700", [4700]],
  ])("reads %s as distinct node limits", (text, nodes) => {
    expect(parseNodeList(text)).toEqual(nodes);
  });

  test.each(["", "217,,320", "217,217", "0", "2.5", "-3", "217, 260", "1e3"])("refuses %j", (text) => {
    expect(parseNodeList(text)).toBeUndefined();
  });
});

describe("the openings a point plays", () => {
  test("runs from its first opening for half its games, one opening a pair", () => {
    expect(lastOpening({ firstOpening: 601, games: 2000 })).toBe(1600);
  });

  test.each([
    [1, 1200, 601, 2000, false],
    [1, 1200, 600, 2000, true],
    [601, 2000, 1, 1200, false],
    [1601, 2000, 601, 2000, false],
    [1, 1200, 1, 1200, true],
  ])("openings from %i for %i games and from %i for %i games overlap: %s", (first, games, otherFirst, otherGames, shared) => {
    const a = point(250, 0, 10, { firstOpening: first, games });
    const b = point(250, 0, 10, { firstOpening: otherFirst, games: otherGames });
    expect(sharesOpenings(a, b)).toBe(shared);
  });
});

describe("matchPoint", () => {
  test("keeps the match's results and its Elo estimate", () => {
    const score: MatchScore = { wins: 2, draws: 1, losses: 1, pairs: [1, 0.5] };
    const estimate = eloEstimate(score);
    const match = { level: "strongClub" as const, nodes: 5800, referenceNodes: 10_000, firstOpening: 1 };
    expect(matchPoint(match, score)).toEqual({
      ...match,
      games: 4,
      wins: 2,
      draws: 1,
      losses: 1,
      delta: estimate.delta,
      low: estimate.low,
      high: estimate.high,
    });
  });
});

describe("pointProblem", () => {
  test("accepts a point with a finite interval around its delta", () => {
    expect(pointProblem(point(250, 3))).toBeUndefined();
  });

  test.each([
    ["odd games", point(250, 0, 10, { games: 1201, losses: 501 })],
    ["results that do not add up", point(250, 0, 10, { wins: 499 })],
    ["an infinite delta", point(250, Infinity)],
    ["no spread, as when every pair scores the same", point(250, 0, 0)],
  ])("refuses %s", (_name, bad) => {
    expect(pointProblem(bad)).toBeDefined();
  });
});

describe("points.tsv", () => {
  test("reads back exactly the points it wrote", () => {
    const points = [onLine(217), point(320, 12.345678901234, 9.87, { firstOpening: 601, games: 2000, wins: 900, losses: 900 })];
    expect(parsePoints(formatPoints(points))).toEqual(points);
  });

  test("reads a file whose lines end in CRLF", () => {
    expect(parsePoints(formatPoints(bracket).replaceAll("\n", "\r\n"))).toEqual(bracket);
  });

  test.each([
    ["no header", formatPoints(bracket).split("\n").slice(1).join("\n"), "the first line must be the header"],
    ["only the header", formatPoints([]), "no points"],
    ["a missing cell", formatPoints(bracket).replace(/\t[^\t]*\n$/, "\n"), "line 4: expected 11 cells"],
    ["an unknown level", formatPoints(bracket).replace("\nclub\t", "\nfull\t"), "line 2: expected 11 cells"],
    ["a node limit of 0", formatPoints([point(0, 0)]), "line 2: expected 11 cells"],
    ["a delta that is not a number", formatPoints([point(250, NaN)]), "line 2: expected 11 cells"],
    ["an empty interval", formatPoints([point(250, 0, 0)]), "line 2: delta +0.0 needs a finite interval"],
  ])("refuses a file with %s", (_name, text, problem) => {
    expect(parsePoints(text)).toContain(problem);
  });
});

describe("mixedPoints", () => {
  test("accepts points from one level against one reference", () => {
    expect(mixedPoints(bracket)).toBeUndefined();
  });

  test.each([
    ["levels", point(4700, 0, 10, { level: "strongClub" })],
    ["reference node limits", point(250, 0, 10, { referenceNodes: 500 })],
  ])("refuses points from different %s", (_name, other) => {
    expect(mixedPoints([...bracket, other])).toContain("points from different matches");
  });
});

describe("fitLine", () => {
  test("needs points at two node limits or more", () => {
    expect(fitLine([onLine(250), point(250, 5)])).toEqual({
      kind: "none",
      reason: "a fit needs points at two node limits or more",
    });
  });

  test("recovers the line the points lie on, against log2 of the nodes", () => {
    const fit = line(bracket);
    expect(fit.slope).toBeCloseTo(120, 9);
    expect(fit.weight).toBeCloseTo(0.03, 12);
    expect(fit.fewestNodes).toBe(200);
    expect(fit.mostNodes).toBe(320);
    expect(predictedDelta(fit, 250).delta).toBeCloseTo(0, 9);
  });

  test("weighs each point by the inverse square of its error", () => {
    const fit = line([point(200, -40, 5), point(320, 40, 5), point(260, 60, 50)]);
    expect(fit.slope).toBeCloseTo(118.076, 3);
    expect(fit.deltaAtCentre).toBeCloseTo(0.2985, 4);
  });

  test("gives the slope a 95% interval from the points' errors", () => {
    const [low, high] = slopeInterval(line(bracket));
    expect(low).toBeCloseTo(79.14, 2);
    expect(high).toBeCloseTo(160.86, 2);
  });

  test("predicts most precisely at the weighted centre of the points", () => {
    const fit = line(bracket);
    expect(predictedDelta(fit, 2 ** fit.centre).error).toBeCloseTo(1 / Math.sqrt(0.03), 9);
    expect(predictedDelta(fit, 1000).error).toBeGreaterThan(predictedDelta(fit, 300).error);
  });
});

describe("crossing", () => {
  test("is where the fitted delta reaches 0, with a 95% interval in nodes", () => {
    expect(crossing(line(bracket))).toEqual({ kind: "crossing", nodes: 250, low: 234, high: 267 });
  });

  test("widens with the points' errors", () => {
    expect(crossing(line([point(200, -30), point(320, 40)]))).toEqual({
      kind: "crossing",
      nodes: 245,
      low: 223,
      high: 269,
    });
  });

  test("gives none when the slope's interval includes 0", () => {
    const result = crossing(line([point(200, -5, 30), point(320, 5, 30)]));
    expect(result.kind).toBe("none");
    expect(result.kind === "none" && result.reason).toContain("is not above 0");
  });

  test("gives none when more nodes play significantly weaker", () => {
    expect(crossing(line([point(200, 40), point(320, -40)])).kind).toBe("none");
  });

  test.each([
    [[point(200, 20), point(260, 50), point(320, 80)], "outside the bracket 200 to 320: add a point beyond it"],
    [[point(200, -80), point(260, -50), point(320, -20)], "outside the bracket 200 to 320: add a point beyond it"],
  ])("gives none when delta reaches 0 outside the bracket", (points, reason) => {
    const result = crossing(line(points));
    expect(result.kind === "none" && result.reason).toContain(reason);
  });
});

describe("confirmationProblem", () => {
  const confirmation = point(260, 3, 7, { firstOpening: 601, games: 2000 });

  test("accepts one point on openings the bracket did not play", () => {
    expect(confirmationProblem(bracket, [confirmation])).toBeUndefined();
  });

  test.each([
    ["no point", []],
    ["two points", [confirmation, { ...confirmation, nodes: 270 }]],
  ])("refuses a confirmation file with %s", (_name, points) => {
    expect(confirmationProblem(bracket, points)).toBe("the confirmation file must hold one point");
  });

  test("refuses a confirmation on the bracket's openings", () => {
    expect(confirmationProblem(bracket, [{ ...confirmation, firstOpening: 600 }])).toBe(
      "the confirmation must play openings the bracket did not",
    );
  });
});

describe("confirmationVerdict", () => {
  const fit = line(bracket);

  test("passes a delta within 25 Elo of 0 whose interval holds the fit's prediction", () => {
    const verdict = confirmationVerdict(fit, point(260, 3, 7, { firstOpening: 601, games: 2000 }));
    expect(verdict.pass).toBe(true);
    expect(verdict.reasons).toEqual([
      "delta +3.0 Elo (95%: -10.7 to +16.7) is within 25 Elo of 0",
      "the fit predicts +6.8 Elo at 260 nodes, inside that interval",
    ]);
  });

  test("misses a delta beyond 25 Elo even when the fit predicted it", () => {
    const verdict = confirmationVerdict(fit, point(320, 42.7, 7));
    expect(verdict.pass).toBe(false);
    expect(verdict.reasons[0]).toContain("beyond 25 Elo of 0");
  });

  test("misses a delta near 0 whose interval does not hold the fit's prediction", () => {
    const verdict = confirmationVerdict(fit, point(320, 10, 7));
    expect(verdict.pass).toBe(false);
    expect(verdict.reasons[1]).toBe("the fit predicts +42.7 Elo at 320 nodes, outside that interval");
  });
});

describe("the printed report", () => {
  test("names a point's level, nodes, openings, results and delta", () => {
    expect(pointText(point(260, 6.8, 7, { firstOpening: 601, games: 2000, wins: 800, draws: 400, losses: 800 }))).toBe(
      "club 260 nodes, openings 601 to 1600: 2000 games, +800 =400 -800: delta +6.8 Elo (95%: -6.9 to +20.5)",
    );
  });

  test("gives the slope and the crossing", () => {
    const fit = line(bracket);
    expect(fitText(fit, crossing(fit))).toBe(
      "fit: +120.0 Elo a doubling (95%: +79.1 to +160.9); delta 0 at 250 nodes (95%: 234 to 267)",
    );
    expect(fitReport(bracket)).toEqual({ lines: [fitText(fit, crossing(fit))], crossed: true });
  });

  test("says why there is no crossing", () => {
    expect(fitReport([point(250, 0)])).toEqual({
      lines: ["no fit: a fit needs points at two node limits or more"],
      crossed: false,
    });
    expect(fitReport([point(200, 20), point(320, 80)]).crossed).toBe(false);
  });
});
