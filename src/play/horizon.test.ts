import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal, type NormalMove } from "chessops/types";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { replay } from "@/game/rules";

import {
  drawHorizon,
  endedCp,
  glanceCp,
  glanceShareOfH1,
  horizonGo,
  mateCp,
  materialCp,
  pickAmongTop,
  scoreClampCp,
  searchedCp,
  type HorizonStrength,
  type NonEmpty,
  type ScoredMove,
} from "./horizon";

const beginner: HorizonStrength = {
  kind: "horizon",
  shares: [
    { horizon: 0, share: 0.15 },
    { horizon: 1, share: 0.5 },
    { horizon: 2, share: 0.35 },
  ],
  topMoves: 6,
  temperatureCp: 80,
};

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

function san(start: Chess, text: string): NormalMove {
  const move = parseSan(start, text);
  if (move === undefined || !isNormal(move)) {
    throw new Error(`illegal test move ${text}`);
  }
  return move;
}

function pawnPush(file: number): NormalMove {
  return { from: 8 + file, to: 16 + file };
}

function scored(cps: NonEmpty<number>): NonEmpty<ScoredMove> {
  const [first, ...rest] = cps;
  return [{ move: pawnPush(0), cp: first }, ...rest.map((cp, at) => ({ move: pawnPush(at + 1), cp }))];
}

function frequencies(pick: (random: number) => NormalMove, draws: number): Map<string, number> {
  const counts = new Map<string, number>();
  for (let draw = 0; draw < draws; draw++) {
    const uci = makeUci(pick((draw + 0.5) / draws));
    counts.set(uci, (counts.get(uci) ?? 0) + 1);
  }
  return counts;
}

describe("drawHorizon", () => {
  test.each([
    [0, 0],
    [0.14, 0],
    [0.16, 1],
    [0.64, 1],
    [0.66, 2],
    [0.999999, 2],
  ])("draws Beginner's horizon at random %f as h%i", (random, horizon) => {
    expect(drawHorizon(beginner.shares, random)).toBe(horizon);
  });
});

describe("pickAmongTop", () => {
  test("never plays a move outside the top K", () => {
    const counts = frequencies((random) => pickAmongTop(scored([50, 40, 30, -500, -900]), 3, 80, random), 1000);
    expect([...counts.keys()].sort()).toEqual(["a2a3", "b2b3", "c2c3"]);
  });

  test("plays each candidate in proportion to exp((score - best) / T)", () => {
    const counts = frequencies((random) => pickAmongTop(scored([0, -80]), 2, 80, random), 10_000);
    const expected = 1 / (1 + Math.exp(-1));
    expect((counts.get("a2a3") ?? 0) / 10_000).toBeCloseTo(expected, 2);
  });

  test("plays the only candidate when K is one", () => {
    expect(makeUci(pickAmongTop(scored([10, 300, 20]), 1, 80, 0.99))).toBe("b2b3");
  });

  test("keeps every move tied at the K-th score", () => {
    const counts = frequencies((random) => pickAmongTop(scored([100, 0, 0, 0]), 2, 1000, random), 1000);
    expect(counts.size).toBe(4);
  });

  test.each([
    ["the shortest mate", [1998, 2000, 1999, 1999], ["b2b3"]],
    ["either of two mates in 1", [2000, 1999, 2000], ["a2a3", "c2c3"]],
    ["the longest defence", [-1999, -1997, -1998], ["b2b3"]],
    ["any of equally long defences", [-1998, -1998, -1999], ["a2a3", "b2b3"]],
  ] as const)("plays %s when it sees a mate, at any K and temperature", (_, cps, moves) => {
    for (const [topMoves, temperatureCp] of [
      [1, 10],
      [6, 80],
      [20, 1000],
    ] as const) {
      const counts = frequencies((random) => pickAmongTop(scored(cps), topMoves, temperatureCp, random), 1000);
      expect([...counts.keys()].sort()).toEqual(moves);
    }
  });
});

describe("move scores", () => {
  test("counts material after the move from the mover's side, for h0", () => {
    const start = position("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1");
    const line = replay(start, [san(start, "Qxd5")]);
    expect(materialCp(line.current, "white")).toBe(900);
    expect(materialCp(line.current, "black")).toBe(-900);
  });

  test("ranks quiet moves of equal material by a tenth of their h1 score, for h0", () => {
    expect(glanceCp(0, 40)).toBe(4);
    expect(glanceCp(0, -40)).toBe(-4);
    expect(glanceCp(100, 0)).toBe(100);
  });

  test("clamps a glance like a searched score, so a mate outranks any material", () => {
    const mating = position("7k/8/6K1/8/8/8/8/R7 w - - 0 1");
    expect(glanceCp(3_900, 100)).toBe(1500);
    expect(glanceCp(-3_900, 0)).toBe(-1500);
    expect(endedCp(replay(mating, [san(mating, "Ra8#")]), "white")).toBeGreaterThan(glanceCp(3_900, 1500));
  });

  test("keeps an h1 mate whole at a glance, either way, whatever the material", () => {
    expect(glanceCp(300, searchedCp({ kind: "mate", moves: -1 }, "white"))).toBe(-1999);
    expect(glanceCp(-300, searchedCp({ kind: "mate", moves: 1 }, "white"))).toBe(1999);
  });

  test("tells every mate shorter than 500 moves from a clamped score, so a glance never discounts one", () => {
    for (let moves = 1; moves < mateCp - scoreClampCp; moves++) {
      for (const mover of ["white", "black"] as const) {
        for (const sign of [1, -1]) {
          const mate = searchedCp({ kind: "mate", moves: sign * moves }, mover);
          expect(glanceCp(0, mate)).toBe(mate);
        }
      }
    }
    expect(glanceCp(0, scoreClampCp)).toBe(scoreClampCp * glanceShareOfH1);
  });

  test("still lets a capture of a defended pawn win the pick at h0", () => {
    const start = position("4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1");
    const capture = san(start, "Nxe5");
    const quiet = san(start, "Nh4");
    const h0 = (move: NormalMove, h1Cp: number) => ({
      move,
      cp: glanceCp(materialCp(replay(start, [move]).current, "white"), h1Cp),
    });
    const scoredAtH0: NonEmpty<ScoredMove> = [h0(quiet, 60), h0(capture, -100)];
    for (const random of [0, 0.5, 0.999]) {
      expect(makeUci(pickAmongTop(scoredAtH0, 1, beginner.temperatureCp, random))).toBe("f3e5");
    }
  });

  test("scores a mating move at the mate score and a stalemating move as a draw, without a search", () => {
    const mating = position("7k/8/6K1/8/8/8/8/R7 w - - 0 1");
    expect(endedCp(replay(mating, [san(mating, "Ra8#")]), "white")).toBe(2000);
    const stalemating = position("7k/5Q2/8/6K1/8/8/8/8 w - - 0 1");
    expect(endedCp(replay(stalemating, [san(stalemating, "Kg6")]), "white")).toBe(0);
    expect(endedCp(replay(stalemating, [san(stalemating, "Qf8+")]), "white")).toBeUndefined();
  });

  test.each([
    [{ kind: "cp", cp: -120 }, "white", -120],
    [{ kind: "cp", cp: -120 }, "black", 120],
    [{ kind: "cp", cp: 2600 }, "white", 1500],
    [{ kind: "cp", cp: -2600 }, "white", -1500],
    [{ kind: "mate", moves: 3 }, "white", 1997],
    [{ kind: "mate", moves: 3 }, "black", -1997],
    [{ kind: "mate", moves: -1 }, "black", 1999],
  ] as const)("turns Stone's score %o into %s's clamped score %i", (score, mover, cp) => {
    expect(searchedCp(score, mover)).toBe(cp);
  });

  test("keeps mates in order: a sooner mate outranks a later one, and any mate outranks the clamp", () => {
    const mateIn = (moves: number) => searchedCp({ kind: "mate", moves }, "white");
    expect(mateIn(1)).toBeGreaterThan(mateIn(6));
    expect(mateIn(6)).toBeGreaterThan(searchedCp({ kind: "cp", cp: 5000 }, "white"));
    expect(mateIn(-6)).toBeGreaterThan(mateIn(-1));
    expect(mateIn(-6)).toBeLessThan(searchedCp({ kind: "cp", cp: -5000 }, "white"));
  });

  test("asks Stone for a completed depth, never a node cutoff", () => {
    expect(horizonGo(2)).toBe("go depth 2");
  });
});
