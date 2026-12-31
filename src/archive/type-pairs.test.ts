import { describe, expect, test } from "vitest";

import { positionTypes2 } from "@/content/papers/position-types-list";

import type { PairCount, TypeCounts } from "./type-counts";
import { contextNames } from "./type-list";
import { eligible, lift, linkedReaching, linkProblems, pairRules, pairsBlock, rankedPairs, rarerType } from "./type-pairs";

const total = 10_000;
const context = contextNames(positionTypes2);

function pair(a: string, b: string, withA: number, withB: number, withBoth: number): PairCount {
  return { a, b, withA, withB, withBoth, total, overlap: withBoth / Math.min(withA, withB), lift: 0, oneFamily: false };
}

const counts = (pairs: readonly PairCount[]): TypeCounts => ({
  run: { list: "", fingerprint: "", games: "", selection: "", commit: "", program: "", positions: total },
  types: [],
  steps: [],
  pairs,
  limits: [],
});

describe("eligible", () => {
  test("takes pairs where each type names at least 0.5% of the positions", () => {
    expect(eligible(pair("outpost", "space-edge", 50, 50, 40), context)).toBe(true);
    expect(eligible(pair("outpost", "space-edge", 49, 50, 40), context)).toBe(false);
  });

  test("takes overlaps of 50% of the rarer type or more", () => {
    expect(eligible(pair("outpost", "space-edge", 100, 400, 50), context)).toBe(true);
    expect(eligible(pair("outpost", "space-edge", 100, 400, 49), context)).toBe(false);
  });

  test("leaves out a pair with a context type", () => {
    expect(eligible(pair("queens-off", "rook-ending", 900, 400, 400), context)).toBe(false);
  });
});

const many = Array.from({ length: 24 }, (_, at) => pair(`a${at}`, `b${at}`, 100, 200, 50 + at));
const tied = [pair("outpost", "space-edge", 100, 100, 60), pair("locked-center", "space-edge", 200, 200, 120)];

const source = { set: "counts", file: "pairs.tsv" };

describe("pairsBlock", () => {
  test("ranks by overlap, highest first, with ties in the file's order", () => {
    expect(rankedPairs(counts([...tied, pair("x", "y", 100, 100, 70)]), context).map((p) => p.a)).toEqual([
      "x",
      "outpost",
      "locked-center",
    ]);
  });

  test("keeps at most 20 pairs and counts the pairs that reached 50% beyond them", () => {
    const block = pairsBlock(counts(many), context, source);
    expect(block.reaching).toHaveLength(pairRules.rows);
    expect(block.reaching[0]?.a).toBe("a23");
    expect(block.more).toBe(4);
  });

  test("counts every pair the floor and the context rule let in, whatever its overlap", () => {
    const pairs = [pair("outpost", "space-edge", 100, 100, 10), pair("queens-off", "outpost", 900, 100, 90)];
    expect(pairsBlock(counts(pairs), context, source)).toMatchObject({ considered: 1, reaching: [], more: 0 });
  });

  test("names the rarer type of a pair first", () => {
    expect(rarerType(pair("outpost", "space-edge", 200, 100, 60))).toEqual(["space-edge", "outpost"]);
    expect(rarerType(pair("outpost", "space-edge", 100, 100, 60))).toEqual(["outpost", "space-edge"]);
  });

  test("finds a linked pair, in either order, that reaches 50% on any floor", () => {
    const pairs = [pair("advanced-passer", "pawn-on-seventh", 10, 20, 6), pair("outpost", "minor-ending", 100, 100, 40)];
    const links = [
      { a: "pawn-on-seventh", b: "advanced-passer", reason: "r" },
      { a: "outpost", b: "minor-ending", reason: "r" },
    ];
    expect(linkedReaching(counts(pairs), links).map((p) => p.a)).toEqual(["advanced-passer"]);
  });

  test("gives the lift as the share with both over the product of the two shares", () => {
    expect(lift(pair("outpost", "space-edge", 100, 200, 50))).toBe(25);
  });
});

describe("linkProblems", () => {
  test("reports a type the list does not hold, a pair linked twice and a type linked to itself", () => {
    const links = [
      { a: "outpost", b: "knight-outpost", reason: "r" },
      { a: "outpost", b: "minor-ending", reason: "r" },
      { a: "minor-ending", b: "outpost", reason: "r" },
      { a: "outpost", b: "outpost", reason: "r" },
    ];
    expect(linkProblems(positionTypes2, links)).toEqual([
      "the linked pairs name knight-outpost, which the list does not hold",
      "the pair minor-ending | outpost is linked twice",
      "outpost is linked to itself",
    ]);
  });
});
