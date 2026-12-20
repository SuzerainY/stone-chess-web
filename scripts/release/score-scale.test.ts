import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";

import { parsePositionLine, type Phase, type SetPosition } from "./positions";
import {
  fewestKeptPerPhase,
  formatFits,
  formatScoreRows,
  judge,
  measureScore,
  scaleCommand,
  scaleFits,
  scaleVerdict,
  scorePositions,
  slopesAgree,
  slopeThroughOrigin,
  unscoredWarning,
  verdictText,
  type Fit,
  type Fits,
  type ScoredPosition,
} from "./score-scale";
import { startUci } from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));

const italian = "opening startpos moves e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8";
const italianFen = "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7";
const rookEnding = "ending fen 7R/6kP/8/p4p2/r7/5K2/8/8 w - - 37 56";
const rookEndingFen = "7R/6kP/8/p4p2/r7/5K2/8/8 w - - 0 56";
const blackToMove = "middlegame fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 4 40";

function setPosition(source: string): SetPosition {
  const parsed = parsePositionLine(1, source);
  if (parsed.kind !== "ok") {
    throw new Error(`test position ${source}: ${parsed.problem}`);
  }
  return parsed.position;
}

function cp(value: number): Score {
  return { kind: "cp", cp: value };
}

const mate: Score = { kind: "mate", moves: 3 };

function scored(phase: Phase, reference: Score | undefined, candidate: Score | undefined): ScoredPosition {
  return { line: 1, phase, reference, candidate };
}

function scaledRows(phase: Phase, count: number, scale: number): readonly ScoredPosition[] {
  return Array.from({ length: count }, (_, index) => scored(phase, cp(scale * (index + 1) * 10), cp((index + 1) * 10)));
}

function fit(pairs: number, slope: number | undefined): Fit {
  const kept = Array.from({ length: pairs }, () => ({ candidate: 1, reference: 1 }));
  return { positions: 30, unscored: 0, mates: 0, beyond: 30 - pairs, pairs: kept, slope };
}

function fitsOf(opening: Fit, middlegame: Fit, ending: Fit, all: Fit): Fits {
  return { opening, middlegame, ending, all };
}

describe("scaleCommand", () => {
  test.each([
    [italian, italianFen],
    [rookEnding, rookEndingFen],
  ])("sends the final position of %s as a FEN with halfmove clock 0", (source, fen) => {
    expect(scaleCommand(setPosition(source))).toBe(`position fen ${fen}`);
  });
});

describe("judge", () => {
  test.each([
    [cp(300), cp(-300), "kept"],
    [cp(0), cp(0), "kept"],
    [cp(301), cp(0), "beyond"],
    [cp(0), cp(-301), "beyond"],
    [mate, cp(0), "mate"],
    [cp(500), mate, "mate"],
    [undefined, cp(0), "unscored"],
    [mate, undefined, "unscored"],
  ])("judges v0.3.0 at %o and the new build at %o as %s", (reference, candidate, fate) => {
    expect(judge(reference, candidate).fate).toBe(fate);
  });

  test("keeps the pair of a kept position", () => {
    expect(judge(cp(120), cp(-80))).toEqual({ fate: "kept", pair: { candidate: -80, reference: 120 } });
  });
});

describe("slopeThroughOrigin", () => {
  test("is the sum of products over the sum of the new build's squares", () => {
    const pairs = [
      { candidate: 1, reference: 2 },
      { candidate: 2, reference: 3 },
    ];
    expect(slopeThroughOrigin(pairs)).toBe(1.6);
  });

  test("is exactly 1 when both builds give the same scores", () => {
    const pairs = [7, -113, 250, -3].map((score) => ({ candidate: score, reference: score }));
    expect(slopeThroughOrigin(pairs)).toBe(1);
  });

  test.each([[[]], [[{ candidate: 0, reference: 40 }]]])("has no value when every new score is 0: %o", (pairs) => {
    expect(slopeThroughOrigin(pairs)).toBeUndefined();
  });
});

describe("slopesAgree", () => {
  test.each([
    [4, 5, true],
    [5, 4, true],
    [1, 1, true],
    [4, 5.0001, false],
    [5.0001, 4, false],
    [-1, 1, false],
    [-1, -1, false],
  ])("opening %f and ending %f agree within 25%%: %s", (opening, ending, agree) => {
    expect(slopesAgree(opening, ending)).toBe(agree);
  });
});

describe("scaleFits", () => {
  test("fits each phase and all positions, counting what each drops", () => {
    const rows = [
      ...scaledRows("opening", 3, 2),
      scored("opening", mate, cp(10)),
      scored("opening", cp(10), undefined),
      ...scaledRows("middlegame", 2, 1),
      scored("middlegame", cp(10), cp(400)),
      ...scaledRows("ending", 2, 1),
    ];
    const fits = scaleFits(rows);
    expect(fits.opening).toMatchObject({ positions: 5, unscored: 1, mates: 1, beyond: 0, slope: 2 });
    expect(fits.opening.pairs).toHaveLength(3);
    expect(fits.middlegame).toMatchObject({ positions: 3, mates: 0, beyond: 1, slope: 1 });
    expect(fits.ending).toMatchObject({ positions: 2, mates: 0, beyond: 0, slope: 1 });
    expect(fits.all).toMatchObject({ positions: 10, unscored: 1, mates: 1, beyond: 1 });
    expect(fits.all.slope).toBeCloseTo(38 / 24, 12);
  });
});

describe("scaleVerdict", () => {
  const kept = fewestKeptPerPhase;

  test("passes with the slope over all kept positions when opening and ending agree", () => {
    expect(scaleVerdict(fitsOf(fit(kept, 1), fit(kept, 1.4), fit(kept, 1.25), fit(3 * kept, 1.2)))).toEqual({
      kind: "pass",
      cpScale: 1.2,
    });
  });

  test("stops when the opening and ending slopes differ by more than 25%", () => {
    expect(scaleVerdict(fitsOf(fit(kept, 1), fit(kept, 1.1), fit(kept, 1.3), fit(3 * kept, 1.1)))).toEqual({
      kind: "diverged",
      opening: 1,
      ending: 1.3,
    });
  });

  test("is invalid when a phase keeps fewer than 20 positions", () => {
    expect(scaleVerdict(fitsOf(fit(kept, 1), fit(kept - 1, 1), fit(kept, 1), fit(3 * kept - 1, 1)))).toEqual({
      kind: "invalid",
      reasons: ["middlegame keeps 19 of 30, fewer than 20"],
    });
  });

  test("counts the positions kept after skipping those with no exact score", () => {
    const opening = [...scaledRows("opening", 19, 1), ...Array(11).fill(scored("opening", cp(10), undefined))];
    const rows = [...opening, ...scaledRows("middlegame", 20, 1), ...scaledRows("ending", 20, 1)];
    expect(scaleVerdict(scaleFits(rows))).toEqual({
      kind: "invalid",
      reasons: ["opening keeps 19 of 30, fewer than 20"],
    });
  });

  test("is invalid when the new build scores every kept position of a fit 0", () => {
    expect(scaleVerdict(fitsOf(fit(kept, undefined), fit(kept, 1), fit(kept, 1), fit(3 * kept, 1)))).toEqual({
      kind: "invalid",
      reasons: ["opening: the new build scores every kept position 0, so there is no slope"],
    });
  });
});

describe("unscoredWarning", () => {
  const scoredRows = (count: number) => scaledRows("middlegame", count, 1);

  test("stays quiet when at most 1% of the searches have no exact score", () => {
    const rows = [...scoredRows(89), scored("ending", cp(10), undefined)];
    expect(unscoredWarning(rows)).toBeUndefined();
  });

  test.each([
    [[scored("ending", undefined, undefined)]],
    [[scored("ending", cp(10), undefined), scored("opening", undefined, cp(10))]],
  ])("warns when more than 1% of the searches have no exact score: %o", (skipped) => {
    const rows = [...scoredRows(90 - skipped.length), ...skipped];
    expect(unscoredWarning(rows)).toBe(
      "WARNING: 2 of 180 searches gave no exact score at 50000 nodes: look into why",
    );
  });
});

describe("verdictText", () => {
  test.each([
    [{ kind: "pass", cpScale: 1.23456 } as const, "PASS: cpScale for v1.0.0 is 1.235 (v0.3.0 = cpScale x v1.0.0)"],
    [
      { kind: "diverged", opening: 1, ending: 1.3 } as const,
      "FAIL: the opening slope 1.000 and the ending slope 1.300 differ by more than 25%: take it to Angela and Murphy",
    ],
    [{ kind: "invalid", reasons: ["a", "b"] } as const, "INVALID:\na\nb"],
  ])("reports %o", (verdict, text) => {
    expect(verdictText(verdict, "v0.3.0", "v1.0.0")).toBe(text);
  });
});

describe("formatting", () => {
  test("lists each fit with its drops and slope", () => {
    const fits = scaleFits([...scaledRows("opening", 2, 1), scored("ending", mate, mate)]);
    expect(formatFits(fits)).toBe(
      [
        "fit\tpositions\tno exact score\tmates dropped\tbeyond 300 cp dropped\tkept\tslope",
        "opening\t2\t0\t0\t0\t2\t1.000",
        "middlegame\t0\t0\t0\t0\t0\t-",
        "ending\t1\t0\t1\t0\t0\t-",
        "all\t3\t0\t1\t0\t2\t1.000",
      ].join("\n"),
    );
  });

  test("lists every score with its fate", () => {
    const rows = [
      scored("opening", cp(12), cp(-40)),
      scored("ending", mate, cp(900)),
      scored("ending", undefined, mate),
    ];
    expect(formatScoreRows(rows)).toBe(
      [
        "line\tphase\treference\tcandidate\tfate",
        "1\topening\tcp 12\tcp -40\tkept",
        "1\tending\tmate 3\tcp 900\tmate",
        "1\tending\tnone\tmate 3\tunscored",
        "",
      ].join("\n"),
    );
  });
});

describe("measureScore", () => {
  test("searches the hmc-0 FEN from a new game and reads the score from White's view", async () => {
    const script = { scores: [[rookEndingFen, "cp -250"]] };
    const engine = await startUci(process.execPath, [fakeEngine, JSON.stringify(script)]);
    const scores = [
      await measureScore(engine, setPosition(rookEnding)),
      await measureScore(engine, setPosition(blackToMove)),
    ];
    await engine.close();
    expect(scores).toEqual([cp(-250), cp(-17)]);
  });

  test("reads a mate from White's view", async () => {
    const engine = await startUci(process.execPath, [fakeEngine, JSON.stringify({ mateWhen: "5PPP/R5K1 b" })]);
    const score = await measureScore(engine, setPosition(blackToMove));
    await engine.close();
    expect(score).toEqual({ kind: "mate", moves: -2 });
  });

  test("gives no score for a search with no exact score", async () => {
    const script = { scores: [[italianFen, "none 0"]] };
    const engine = await startUci(process.execPath, [fakeEngine, JSON.stringify(script)]);
    const score = await measureScore(engine, setPosition(italian));
    await engine.close();
    expect(score).toBeUndefined();
  });
});

describe("scorePositions", () => {
  test("scores each position with both builds, in the set's order", async () => {
    const reference = await startUci(process.execPath, [fakeEngine, JSON.stringify({})]);
    const candidate = await startUci(process.execPath, [
      fakeEngine,
      JSON.stringify({ scores: [[italianFen, "cp 40"]] }),
    ]);
    const rows = await scorePositions(reference, candidate, [setPosition(italian), setPosition(rookEnding)]);
    await Promise.all([reference.close(), candidate.close()]);
    expect(rows).toEqual([scored("opening", cp(17), cp(40)), scored("ending", cp(17), cp(17))]);
  });
});
