import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import type { ByColor, Color } from "chessops/types";
import { opposite } from "chessops/util";
import { describe, expect, test } from "vitest";

import { whiteView, type Score } from "@/engine/score";

import { acceptsDraw, drawCheckGo, isLevelEnding, type DrawOffer } from "./draw-offer";

const cp = (value: number): Score => ({ kind: "cp", cp: value });
const mate = (moves: number): Score => ({ kind: "mate", moves });

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

function fullMaterialAtMove(fullmove: number): Chess {
  return position(`rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 ${fullmove}`);
}

function middlegameOffer(stoneColor: Color): DrawOffer {
  return { position: fullMaterialAtMove(20), stoneColor, clockMs: undefined };
}

describe("acceptsDraw after the opening, outside a level ending", () => {
  test.each([
    [cp(-30), "white", true],
    [cp(-29), "white", false],
    [cp(-250), "white", true],
    [cp(0), "white", false],
    [cp(40), "white", false],
    [mate(-3), "white", true],
    [mate(5), "white", false],
  ] as const)("as White, Stone answers a score of %o from White's view with %s", (score, color, accepts) => {
    expect(acceptsDraw(score, middlegameOffer(color))).toBe(accepts);
  });

  test.each([
    [cp(30), true],
    [cp(29), false],
    [cp(-200), false],
    [mate(4), true],
    [mate(-2), false],
  ] as const)("as Black, Stone reads White's %o from its own side, accepting: %s", (score, accepts) => {
    expect(acceptsDraw(score, middlegameOffer("black"))).toBe(accepts);
  });

  test("scores the offered position with a short node-limited search, the same on every clock", () => {
    expect(drawCheckGo).toMatch(/^go nodes \d+$/);
  });

  test("declines when the search gave no score", () => {
    expect(acceptsDraw(undefined, middlegameOffer("white"))).toBe(false);
  });
});

const queenAndRookEach = "3qr1k1/5ppp/8/8/8/8/5PPP/3QR1K1 w - - 0 1";
const queenAndRookAgainstQueenRookAndKnight = "3qr1k1/5ppp/2n5/8/8/8/5PPP/3QR1K1 w - - 0 1";
const queenAndRookAgainstQueenRookAndBishop = "3qr1k1/5ppp/2b5/8/8/8/5PPP/3QR1K1 w - - 0 1";

describe("acceptsDraw in the opening", () => {
  test.each([
    ["the start position at -0.3", Chess.default(), cp(-30), false],
    ["the start position at -2.5", Chess.default(), cp(-250), false],
    ["full material at move 19 at -0.3", fullMaterialAtMove(19), cp(-30), false],
    ["full material at move 20 at -0.3", fullMaterialAtMove(20), cp(-30), true],
    ["a set-up position at move 1 with material weight 12 at -0.3", position(queenAndRookEach), cp(-30), true],
    [
      "a set-up position at move 1 with material weight 13 at -0.3",
      position(queenAndRookAgainstQueenRookAndKnight),
      cp(-30),
      false,
    ],
    [
      "a set-up position at move 1 with material weight 13, a bishop extra, at -0.3",
      position(queenAndRookAgainstQueenRookAndBishop),
      cp(-30),
      false,
    ],
    ["the start position when Stone is being mated", Chess.default(), mate(-3), true],
  ] as const)("as Black, Stone answers %s with %s", (_name, start, own, accepts) => {
    const offer = { position: start, stoneColor: "black", clockMs: undefined } as const;
    expect(acceptsDraw(whiteView(own, "black"), offer)).toBe(accepts);
  });
});

const rookEnding = "4r1k1/5pp1/7p/8/8/7P/5PP1/R5K1 w - - 0 40";
const fourPawnsEach = "4r1k1/p4pp1/7p/8/8/7P/P4PP1/R5K1 w - - 0 40";
const fivePawnsEach = "4r1k1/pp3pp1/7p/8/8/7P/PP3PP1/R5K1 w - - 0 40";
const bishopAgainstKnight = "8/8/3k4/2n5/8/8/3BK3/8 w - - 0 60";
const oppositeBishops = "8/5pk1/3b2p1/7p/7P/6P1/4BPK1/8 b - - 0 45";
const twoMinorsEach = "6k1/5pp1/2nb3p/8/8/2NB3P/5PP1/6K1 w - - 0 38";
const queens = "6k1/4qpp1/7p/8/8/7P/5PP1/3Q2K1 w - - 0 40";
const rookAndKnightEach = "4r1k1/5pp1/2n4p/8/8/2N4P/5PP1/R5K1 w - - 0 35";
const rookAgainstKnight = "8/8/3k4/2n5/8/8/4K3/7R b - - 0 60";
const pawnEnding = "8/5pk1/6p1/7p/7P/6P1/5PK1/8 w - - 0 50";
const rookAndPawnAgainstRook = "8/8/4k3/8/4P3/4K3/r7/7R b - - 0 50";

type Clocks = { readonly visitorMs: number; readonly stoneMs: number };

type LevelEndingCase = {
  readonly id: string;
  readonly fen: string;
  readonly stone: Color;
  readonly own: Score;
  readonly clocks?: Clocks;
  readonly accepts: boolean;
};

const levelEndingCases: readonly LevelEndingCase[] = [
  { id: "1, R v R with 3 v 3 pawns", fen: rookEnding, stone: "black", own: cp(0), accepts: true },
  { id: "1b, at the +0.2 ceiling", fen: rookEnding, stone: "black", own: cp(20), accepts: true },
  { id: "1c, just over the ceiling", fen: rookEnding, stone: "black", own: cp(21), accepts: false },
  { id: "1d, Stone mates in 5", fen: rookEnding, stone: "black", own: mate(5), accepts: false },
  { id: "2, 4 pawns each", fen: fourPawnsEach, stone: "black", own: cp(0), accepts: true },
  { id: "3, 5 pawns each", fen: fivePawnsEach, stone: "black", own: cp(0), accepts: false },
  { id: "3b, 5 pawns each at -0.3", fen: fivePawnsEach, stone: "black", own: cp(-30), accepts: true },
  { id: "4, B v N", fen: bishopAgainstKnight, stone: "black", own: cp(5), accepts: true },
  { id: "5, opposite bishops", fen: oppositeBishops, stone: "white", own: cp(20), accepts: true },
  { id: "6, two minors each", fen: twoMinorsEach, stone: "black", own: cp(0), accepts: true },
  { id: "7, queens", fen: queens, stone: "black", own: cp(0), accepts: false },
  { id: "7b, queens at -0.3", fen: queens, stone: "black", own: cp(-30), accepts: true },
  { id: "8, R+N each", fen: rookAndKnightEach, stone: "black", own: cp(0), accepts: false },
  { id: "9, R v N", fen: rookAgainstKnight, stone: "white", own: cp(0), accepts: false },
  { id: "10, pawn ending", fen: pawnEnding, stone: "black", own: cp(0), accepts: false },
  { id: "10b, pawn ending at -0.3", fen: pawnEnding, stone: "black", own: cp(-30), accepts: true },
  { id: "11, R+P v R at +0.6", fen: rookAndPawnAgainstRook, stone: "white", own: cp(60), accepts: false },
  { id: "11b, R+P v R at +0.15", fen: rookAndPawnAgainstRook, stone: "white", own: cp(15), accepts: true },
  {
    id: "12, the visitor has exactly half of Stone's time",
    fen: rookEnding,
    stone: "black",
    own: cp(0),
    clocks: { visitorMs: 30_000, stoneMs: 60_000 },
    accepts: true,
  },
  {
    id: "12b, the visitor has a millisecond less than half",
    fen: rookEnding,
    stone: "black",
    own: cp(0),
    clocks: { visitorMs: 29_999, stoneMs: 60_000 },
    accepts: false,
  },
  {
    id: "12c, the clock never blocks -0.3",
    fen: rookEnding,
    stone: "black",
    own: cp(-30),
    clocks: { visitorMs: 5_000, stoneMs: 60_000 },
    accepts: true,
  },
  {
    id: "12d, both short of time but within the odds",
    fen: rookEnding,
    stone: "black",
    own: cp(0),
    clocks: { visitorMs: 5_000, stoneMs: 8_000 },
    accepts: true,
  },
];

function clockMs(stone: Color, clocks: Clocks | undefined): ByColor<number> | undefined {
  if (clocks === undefined) {
    return undefined;
  }
  const byColor: ByColor<number> = { white: 0, black: 0 };
  byColor[stone] = clocks.stoneMs;
  byColor[opposite(stone)] = clocks.visitorMs;
  return byColor;
}

describe("acceptsDraw in a level ending", () => {
  test.each(levelEndingCases)("case $id: accepts $accepts", ({ fen, stone, own, clocks, accepts }) => {
    const offer = { position: position(fen), stoneColor: stone, clockMs: clockMs(stone, clocks) };
    expect(acceptsDraw(whiteView(own, stone), offer)).toBe(accepts);
  });

  test.each(levelEndingCases)("case $id: the visitor is to move", ({ fen, stone }) => {
    expect(position(fen).turn).toBe(opposite(stone));
  });
});

describe("isLevelEnding", () => {
  test.each([
    ["a queen and rook each", "3qr1k1/5pp1/7p/8/8/7P/5PP1/3QR1K1 w - - 0 40", false],
    ["two rooks each","r3r1k1/5pp1/7p/8/8/7P/5PP1/R3R1K1 w - - 0 40", false],
    ["a rook against two knights of the same weight", "4r1k1/5pp1/7p/8/8/2NN3P/5PP1/6K1 w - - 0 40", false],
    ["the bishop pair against bishop and knight", "6k1/5pp1/2bb3p/8/8/2NB3P/5PP1/6K1 w - - 0 40", true],
    ["5 pawns against 4", "4r1k1/p4pp1/7p/8/8/7P/PP3PP1/R5K1 w - - 0 40", false],
    ["4 pawns against 1", "4r1k1/p4pp1/7p/8/8/8/6P1/R5K1 w - - 0 40", true],
    ["bare kings", "8/8/4k3/8/8/4K3/8/8 w - - 0 60", false],
  ] as const)("with %s gives %s", (_name, fen, level) => {
    expect(isLevelEnding(position(fen).board)).toBe(level);
  });
});
