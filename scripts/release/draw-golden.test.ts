import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import {
  drawsPass,
  formatResults,
  goldenDifferences,
  measureOffers,
  offerResults,
  pairResults,
  parseGolden,
  type GoldenOffer,
  type MeasuredOffer,
} from "./draw-golden";
import { startUci } from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));
const goldenFile = fileURLToPath(new URL("./data/draw-offers.txt", import.meta.url));

const x3 =
  "X3 | r2qr1k1/3b1ppp/2pb1nn1/3p2B1/8/2NBP3/2Q1NPPP/1R3RK1 w - - 0 22 | stone black | expect decline | raw cp -110 | stone-view cp 110 | flips no";
const p1a =
  "P1a | 2r2rk1/1q3ppp/p3p3/1p6/3P4/P2Q1N2/1P3PPP/5RK1 b - - 0 25 | stone white | expect accept | raw cp 181 | stone-view cp -181 | flips no";
const p1b =
  "P1b | 5rk1/1p3ppp/p2q1n2/3p4/1P6/P3P3/1Q3PPP/2R2RK1 w - - 0 25 | stone black | expect accept | raw cp 173 | stone-view cp -173 | flips no";
const s1 =
  "S1 | r5k1/pp3pp1/7p/8/8/5K1P/PP3PP1/2R5 w - - 80 70 | stone black | expect accept | raw cp 40 | stone-view cp -40 | flips expected";
const o2 =
  "O2 | r1bqk2r/pp2bppp/2np1n2/4p3/2B1P3/2N2N1P/PP2QPP1/R1BR2K1 b kq - 0 10 | stone white | expect decline | raw cp 10 | stone-view cp -10 | flips no";
const l1 =
  "L1 | 4r1k1/5pp1/7p/8/8/7P/5PP1/R5K1 w - - 0 40 | stone black | expect accept | raw cp 13 | stone-view cp -13 | flips no";

function golden(...lines: readonly string[]): readonly GoldenOffer[] {
  const parsed = parseGolden(`${lines.join("\n")}\n`);
  if (parsed.kind === "error") {
    throw new Error(parsed.problems.join("; "));
  }
  return parsed.offers;
}

function problems(...lines: readonly string[]): readonly string[] {
  const parsed = parseGolden(`${lines.join("\n")}\n`);
  return parsed.kind === "error" ? parsed.problems : [];
}

function measured(id: string, raw: MeasuredOffer["raw"], verdict: MeasuredOffer["verdict"]): MeasuredOffer {
  return { id, raw, verdict };
}

describe("the committed golden file", () => {
  test("holds 20 valid offers, two sentinels that may flip and two colour-flipped pairs", () => {
    const parsed = parseGolden(readFileSync(goldenFile, "utf8"));
    expect(parsed.kind === "error" ? parsed.problems : []).toEqual([]);
    const offers = parsed.kind === "ok" ? parsed.offers : [];
    expect(offers).toHaveLength(20);
    expect(offers.filter((offer) => offer.flips).map((offer) => offer.id)).toEqual(["S1", "S2"]);
    expect(pairResults(offerResults(offers, offers.map((offer) => measured(offer.id, offer.raw, offer.expect)))))
      .toEqual([
        { ids: ["P1a", "P1b"], gapCp: 8, agrees: true },
        { ids: ["P2a", "P2b"], gapCp: 5, agrees: true },
      ]);
  });
});

describe("parseGolden", () => {
  test("reads each offer's fields, skipping notes, with LF or CRLF endings", () => {
    const parsed = parseGolden(`# note\r\n${x3}\r\n`);
    expect(parsed.kind === "ok" && parsed.offers[0]).toMatchObject({
      line: 2,
      id: "X3",
      stone: "black",
      expect: "decline",
      raw: { kind: "cp", cp: -110 },
      stoneView: { kind: "cp", cp: 110 },
      flips: false,
    });
    expect(problems(`# note`, x3)).toEqual([]);
  });

  test.each([
    ["a line in another format", x3.replace(" | flips no", ""), "line 1 is not"],
    ["an impossible FEN", x3.replace("1R3RK1", "1R3RKK"), "X3: the FEN is"],
    ["Stone to move", x3.replace("stone black", "stone white").replace("stone-view cp 110", "stone-view cp -110"), "Stone is to move"],
    ["a stone-view that does not follow from raw", x3.replace("stone-view cp 110", "stone-view cp -110"), "stone-view should be cp 110"],
    ["a verdict the site's rule would not give", x3.replace("expect decline", "expect accept"), "the other verdict"],
    [
      "a score within 50 cp of -30 after the opening, outside a level ending",
      x3.replace("raw cp -110", "raw cp 50").replace("stone-view cp 110", "stone-view cp -50").replace("decline", "accept"),
      "within 50 cp of -30",
    ],
  ])("refuses %s", (_case, line, problem) => {
    expect(problems(line).join("; ")).toContain(problem);
  });

  test.each([
    ["the opening", o2],
    ["a level ending", l1],
    ["a sentinel", s1],
  ])("lets a score near -30 stand in %s", (_case, line) => {
    expect(problems(line)).toEqual([]);
  });

  test("refuses a pair without both halves, in order, and an id used twice", () => {
    expect(problems(p1a)).toEqual(["P1: a pair needs P1a then P1b"]);
    expect(problems(p1b, p1a)).toEqual(["P1: a pair needs P1a then P1b"]);
    expect(problems(x3, x3)).toEqual(["X3: the id is used twice"]);
    expect(problems(p1a, p1b)).toEqual([]);
  });

  test("refuses a file without a final newline", () => {
    expect(parseGolden(x3)).toEqual({ kind: "error", problems: ["the golden file must end with a newline"] });
  });
});

describe("measureOffers", () => {
  test("searches each offer with the site's draw check and decides it with the site's rule", async () => {
    const engine = await startUci(process.execPath, [fakeEngine, JSON.stringify({ mateWhen: "4r1k1" })]);
    const results = await measureOffers(engine, golden(x3, l1));
    await engine.close();
    expect(results).toEqual([
      { id: "X3", raw: { kind: "cp", cp: 17 }, verdict: "decline" },
      { id: "L1", raw: { kind: "mate", moves: 2 }, verdict: "accept" },
    ]);
  });
});

describe("comparing with the golden file", () => {
  const offers = golden(x3, s1, p1a, p1b);

  test("lists every raw score that differs from the golden one", () => {
    const found = [
      measured("X3", { kind: "cp", cp: -110 }, "decline"),
      measured("S1", { kind: "cp", cp: 41 }, "accept"),
      measured("P1a", undefined, "decline"),
      measured("P1b", { kind: "cp", cp: 173 }, "accept"),
    ];
    expect(goldenDifferences(offers, found)).toEqual([
      "S1: golden raw cp 40, measured cp 41",
      "P1a: golden raw cp 181, measured none",
    ]);
  });

  test.each([
    ["the golden verdicts", "decline", "accept", ["same", "sentinelHeld"], true],
    ["a sentinel's expected flip", "decline", "decline", ["same", "expectedFlip"], true],
    ["any other changed verdict", "accept", "accept", ["changed", "sentinelHeld"], false],
  ] as const)("with %s, passes: %s", (_case, x3Verdict, s1Verdict, outcomes, pass) => {
    const found = [
      measured("X3", { kind: "cp", cp: -110 }, x3Verdict),
      measured("S1", { kind: "cp", cp: 40 }, s1Verdict),
      measured("P1a", { kind: "cp", cp: 181 }, "accept"),
      measured("P1b", { kind: "cp", cp: 173 }, "accept"),
    ];
    const results = offerResults(offers, found);
    expect(results.slice(0, 2).map((result) => result.outcome)).toEqual(outcomes);
    expect(drawsPass(results, pairResults(results))).toBe(pass);
  });

  test.each([
    [181, 156, 25, true],
    [181, 155, 26, false],
    [-181, 173, 354, false],
  ])("a pair scored %i and %i from the visitor's side is %i cp apart, agreeing: %s", (a, b, gap, agrees) => {
    const results = offerResults(offers, [
      measured("X3", { kind: "cp", cp: -110 }, "decline"),
      measured("S1", { kind: "cp", cp: 40 }, "accept"),
      measured("P1a", { kind: "cp", cp: a }, "accept"),
      measured("P1b", { kind: "cp", cp: b }, "accept"),
    ]);
    expect(pairResults(results)).toEqual([{ ids: ["P1a", "P1b"], gapCp: gap, agrees }]);
  });

  test("does not compare a pair when either half is a mate", () => {
    const results = offerResults(offers, [
      measured("X3", { kind: "cp", cp: -110 }, "decline"),
      measured("S1", { kind: "cp", cp: 40 }, "accept"),
      measured("P1a", { kind: "mate", moves: 3 }, "decline"),
      measured("P1b", { kind: "cp", cp: 173 }, "accept"),
    ]);
    expect(pairResults(results)).toEqual([{ ids: ["P1a", "P1b"], gapCp: undefined, agrees: false }]);
  });

  test("prints one row per offer and one per pair", () => {
    const results = offerResults(offers, [
      measured("X3", { kind: "cp", cp: -110 }, "decline"),
      measured("S1", { kind: "cp", cp: 40 }, "decline"),
      measured("P1a", { kind: "cp", cp: 181 }, "accept"),
      measured("P1b", { kind: "mate", moves: 2 }, "decline"),
    ]);
    expect(formatResults(results, pairResults(results)).split("\n")).toEqual([
      "id\texpect\tverdict\tgolden stone-view\tmeasured stone-view\tnote",
      "X3\tdecline\tdecline\tcp 110\tcp 110\t",
      "S1\taccept\tdecline\tcp -40\tcp -40\t" +
        "sentinel flipped, as only the 50-move scaling should make it: take it to Murphy",
      "P1a\taccept\taccept\tcp -181\tcp -181\t",
      "P1b\taccept\tdecline\tcp -173\tmate -2\tCHANGED",
      "pair P1a/P1b: not both cp, beyond 25 cp",
    ]);
  });
});
