import { fileURLToPath } from "node:url";

import type { Color } from "chessops/types";
import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";

import { parsePositionLine, type Phase, type SetPosition } from "./positions";
import {
  formatFits,
  formatOffsets,
  formatScoreRows,
  judge,
  measureScore,
  scaleCommand,
  scaleFits,
  scaleOffsets,
  scaleVerdict,
  scorePositions,
  slopesAgree,
  unscoredWarning,
  verdictText,
  type ScoredPosition,
} from "./score-scale";
import { startUci } from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));

const italian = "opening startpos moves e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8";
const italianFen = "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7";
const rookEnding = "ending fen 7R/6kP/8/p4p2/r7/5K2/8/8 w - - 37 56";
const rookEndingFen = "7R/6kP/8/p4p2/r7/5K2/8/8 w - - 0 56";
const blackToMove = "middlegame fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 4 40";

const floorText = "add positions or take it to Angela and Murphy";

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

function scored(
  phase: Phase,
  reference: Score | undefined,
  candidate: Score | undefined,
  turn: Color = "white",
): ScoredPosition {
  return { line: 1, phase, turn, reference, candidate };
}

function sumOf(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

function standardized(values: readonly number[]): readonly number[] {
  const sd = Math.sqrt(sumOf(values.map((value) => value * value)) / values.length);
  return values.map((value) => value / sd);
}

type Shape = { readonly r: number; readonly slope: number; readonly offset?: number; readonly count?: number };

function shaped(phase: Phase, { r, slope, offset = 0, count = 30 }: Shape): readonly ScoredPosition[] {
  const centred = Array.from({ length: count }, (_, index) => index - (count - 1) / 2);
  const alternating = centred.map((_, index) => (index % 2 === 0 ? 1 : -1));
  const along = sumOf(alternating.map((value, index) => value * (centred[index] ?? 0)));
  const lean = along / sumOf(centred.map((x) => x * x));
  const u = standardized(centred);
  const v = standardized(alternating.map((value, index) => value - lean * (centred[index] ?? 0)));
  return u.map((ui, index) => {
    const reference = 40 * slope * (r * ui + Math.sqrt(1 - r * r) * (v[index] ?? 0)) + offset;
    return scored(phase, cp(reference), cp(40 * ui), index % 2 === 0 ? "white" : "black");
  });
}

function phasesShaped(opening: Shape, middlegame: Shape, ending: Shape): readonly ScoredPosition[] {
  return [...shaped("opening", opening), ...shaped("middlegame", middlegame), ...shaped("ending", ending)];
}

const agreeing: Shape = { r: 0.9, slope: 1.1 };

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
    expect(judge(scored("opening", reference, candidate)).fate).toBe(fate);
  });

  test("keeps the pair of a kept position with its side to move", () => {
    expect(judge(scored("opening", cp(120), cp(-80), "black"))).toEqual({
      fate: "kept",
      pair: { candidate: -80, reference: 120, turn: "black" },
    });
  });
});

describe("slopesAgree", () => {
  test.each([
    [4, 5, true],
    [5, 4, true],
    [1, 1, true],
    [4, 5.0001, false],
    [5.0001, 4, false],
  ])("opening %f and ending %f agree within 25%%: %s", (opening, ending, agree) => {
    expect(slopesAgree(opening, ending)).toBe(agree);
  });
});

describe("scaleFits", () => {
  test("fits each phase and all positions by the spread of each build's scores, counting what each drops", () => {
    const rows = [
      scored("opening", cp(20), cp(10)),
      scored("opening", cp(60), cp(30)),
      scored("opening", mate, cp(10)),
      scored("opening", cp(10), undefined),
      scored("middlegame", cp(10), cp(400)),
      scored("ending", cp(-40), cp(-20)),
      scored("ending", cp(40), cp(20)),
    ];
    const fits = scaleFits(rows);
    expect(fits.opening).toMatchObject({ positions: 4, unscored: 1, mates: 1, beyond: 0 });
    expect(fits.opening.fit?.slope).toBeCloseTo(2, 12);
    expect(fits.middlegame).toMatchObject({ positions: 1, beyond: 1, fit: undefined });
    expect(fits.all).toMatchObject({ positions: 7, unscored: 1, mates: 1, beyond: 1 });
    expect(fits.all.pairs).toHaveLength(4);
    expect(fits.all.fit?.slope).toBeCloseTo(2, 12);
  });

  test("leaves the slope unchanged under a constant offset", () => {
    const plain = scaleFits(shaped("opening", { r: 0.8, slope: 1.2 })).opening.fit;
    const offset = scaleFits(shaped("opening", { r: 0.8, slope: 1.2, offset: 60 })).opening.fit;
    expect(offset?.slope).toBeCloseTo(plain?.slope ?? 0, 12);
    expect(offset?.slope).toBeCloseTo(1.2, 12);
    expect(offset?.r).toBeCloseTo(0.8, 12);
  });
});

describe("scaleOffsets", () => {
  test("averages the new build's lead over kept positions, overall and by side to move", () => {
    const rows = [
      scored("opening", cp(10), cp(40), "white"),
      scored("opening", cp(-20), cp(0), "white"),
      scored("ending", cp(50), cp(40), "black"),
      scored("ending", mate, cp(0), "black"),
    ];
    expect(scaleOffsets(scaleFits(rows))).toEqual({ all: 40 / 3, white: 25, black: -10 });
  });

  test("has no offset for a side with no kept position", () => {
    expect(scaleOffsets(scaleFits([scored("opening", cp(10), cp(40), "white")]))).toEqual({
      all: 30,
      white: 30,
      black: undefined,
    });
  });
});

describe("scaleVerdict", () => {
  test("passes with the overall slope when every phase agrees and opening and ending scale alike", () => {
    const verdict = scaleVerdict(scaleFits(phasesShaped(agreeing, agreeing, agreeing)));
    expect(verdict).toMatchObject({ kind: "pass", warnings: [] });
    expect(verdict.kind === "pass" ? verdict.cpScale : 0).toBeCloseTo(1.1, 12);
  });

  test.each([
    [0.69, ["opening: r 0.69 is below 0.7, so the builds agree loosely"]],
    [0.51, ["opening: r 0.51 is below 0.7, so the builds agree loosely"]],
    [0.71, []],
  ])("passes a phase at r %f with warnings %o", (r, warnings) => {
    const verdict = scaleVerdict(scaleFits(phasesShaped({ r, slope: 1.1 }, agreeing, agreeing)));
    expect(verdict).toMatchObject({ kind: "pass", warnings });
  });

  test("fails a phase whose builds rank the positions too differently", () => {
    const verdict = scaleVerdict(scaleFits(phasesShaped(agreeing, { r: 0.49, slope: 1.1 }, agreeing)));
    expect(verdict).toEqual({
      kind: "fail",
      reasons: [`builds rank these positions too differently for one scale in middlegame: ${floorText}`],
    });
  });

  test("fails when the opening and ending slopes differ by more than 25%", () => {
    const verdict = scaleVerdict(scaleFits(phasesShaped({ r: 0.9, slope: 1 }, agreeing, { r: 0.9, slope: 1.3 })));
    expect(verdict).toEqual({
      kind: "fail",
      reasons: [
        "the opening slope 1.000 and the ending slope 1.300 differ by more than 25%: take it to Angela and Murphy",
      ],
    });
  });

  test("is invalid when a phase keeps fewer than 20 positions after every drop", () => {
    const opening = [...shaped("opening", { r: 0.9, slope: 1.1, count: 19 }), scored("opening", cp(10), undefined)];
    const rows = [...opening, ...shaped("middlegame", agreeing), ...shaped("ending", agreeing)];
    expect(scaleVerdict(scaleFits(rows))).toEqual({
      kind: "invalid",
      reasons: ["opening keeps 19 of 20, fewer than 20"],
    });
  });

  test("is invalid when a build gives every kept position of a fit the same score", () => {
    const flat = Array.from({ length: 30 }, () => scored("opening", cp(15), cp(0)));
    const rows = [...flat, ...shaped("middlegame", agreeing), ...shaped("ending", agreeing)];
    expect(scaleVerdict(scaleFits(rows))).toEqual({
      kind: "invalid",
      reasons: ["opening: a build gives every kept position the same score, so there is no slope"],
    });
  });
});

describe("unscoredWarning", () => {
  const scoredRows = (count: number) => shaped("middlegame", { r: 0.9, slope: 1, count });

  test("stays quiet when at most 1% of the searches have no exact score", () => {
    const rows = [...scoredRows(89), scored("ending", cp(10), undefined)];
    expect(unscoredWarning(rows)).toBeUndefined();
  });

  test.each([
    [[scored("ending", undefined, undefined)]],
    [[scored("ending", cp(10), undefined), scored("opening", undefined, cp(10))]],
  ])("warns when more than 1% of the searches have no exact score: %o", (skipped) => {
    const rows = [...scoredRows(90 - skipped.length), ...skipped];
    expect(unscoredWarning(rows)).toBe("WARNING: 2 of 180 searches gave no exact score at 50000 nodes: look into why");
  });
});

describe("verdictText", () => {
  const loose = "opening: r 0.62 is below 0.7, so the builds agree loosely";

  test.each([
    [
      { kind: "pass", cpScale: 1.23456, warnings: [loose] } as const,
      `WARNING: ${loose}\n` +
        "PASS: cpScale for v1.0.0 is 1.235 (v0.3.0 = cpScale x v1.0.0, about each build's own mean)",
    ],
    [{ kind: "fail", reasons: ["a", "b"] } as const, "FAIL: a\nFAIL: b"],
    [{ kind: "invalid", reasons: ["a", "b"] } as const, "INVALID:\na\nb"],
  ])("reports %o", (verdict, text) => {
    expect(verdictText(verdict, "v0.3.0", "v1.0.0")).toBe(text);
  });
});

describe("formatting", () => {
  test("lists each fit with its drops, r, slope and interval", () => {
    const rows = [scored("opening", cp(20), cp(10)), scored("opening", cp(60), cp(30)), scored("ending", mate, mate)];
    expect(formatFits(scaleFits(rows))).toBe(
      [
        "fit\tpositions\tno exact score\tmates dropped\tbeyond 300 cp dropped\tkept\tr\tslope\t95% interval",
        "opening\t2\t0\t0\t0\t2\t1.00\t2.000\t2.000 to 2.000",
        "middlegame\t0\t0\t0\t0\t0\t-\t-\t-",
        "ending\t1\t0\t1\t0\t0\t-\t-\t-",
        "all\t3\t0\t1\t0\t2\t1.00\t2.000\t2.000 to 2.000",
      ].join("\n"),
    );
  });

  test("states the offsets as information only", () => {
    expect(formatOffsets({ all: 3.24, white: 12, black: undefined })).toBe(
      "offset, new build minus reference over kept positions (information only): " +
        "all +3.2 cp, White to move +12.0 cp, Black to move - cp",
    );
  });

  test("lists every score with its side to move and fate", () => {
    const rows = [
      scored("opening", cp(12), cp(-40)),
      scored("ending", mate, cp(900), "black"),
      scored("ending", undefined, mate),
    ];
    expect(formatScoreRows(rows)).toBe(
      [
        "line\tphase\tturn\treference\tcandidate\tfate",
        "1\topening\twhite\tcp 12\tcp -40\tkept",
        "1\tending\tblack\tmate 3\tcp 900\tmate",
        "1\tending\twhite\tnone\tmate 3\tunscored",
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
  test("scores each position with both builds, in the set's order, with its side to move", async () => {
    const reference = await startUci(process.execPath, [fakeEngine, JSON.stringify({})]);
    const candidate = await startUci(process.execPath, [
      fakeEngine,
      JSON.stringify({ scores: [[italianFen, "cp 40"]] }),
    ]);
    const rows = await scorePositions(reference, candidate, [setPosition(italian), setPosition(blackToMove)]);
    await Promise.all([reference.close(), candidate.close()]);
    expect(rows).toEqual([
      { line: 1, phase: "opening", turn: "white", reference: cp(17), candidate: cp(40) },
      { line: 1, phase: "middlegame", turn: "black", reference: cp(-17), candidate: cp(-17) },
    ]);
  });
});
