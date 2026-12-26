import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal, type NormalMove } from "chessops/types";
import { parseUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { legalMoveCount, legalUciMoves } from "@/game/moves";
import { replay } from "@/game/rules";

import { levelStrengths, type LevelId, type ReplyKind } from "./levels";
import { isRecapture, replyDelayMs, replyFacts, replyKind, type ReplyFacts, type ReplyTiming } from "./pacing";

const instant: ReplyTiming = { searchMs: 0, clock: undefined };
const middlegame: ReplyFacts = {
  moveNumber: 12,
  phase: 20,
  legalMoves: 30,
  recapture: false,
  mates: false,
  converting: false,
  fromTable: false,
};
const pacedLevels = ["beginner", "casual", "club", "strongClub"] as const satisfies readonly LevelId[];
const randoms = [0, 0.25, 0.5, 0.75, 0.999];

function sanMoves(sans: readonly string[]): NormalMove[] {
  const position = Chess.default();
  return sans.map((san) => {
    const move = parseSan(position, san);
    if (move === undefined || !isNormal(move)) {
      throw new Error(`illegal test move ${san}`);
    }
    position.play(move);
    return move;
  });
}

function factsAt(level: LevelId, fen: string, ucis: readonly string[], reply: string): ReplyFacts {
  const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  const moves = legalUciMoves(start, ucis) ?? [];
  const move = parseUci(reply);
  if (move === undefined || !isNormal(move)) {
    throw new Error(`illegal test move ${reply}`);
  }
  return replyFacts(levelStrengths[level], replay(start, moves), moves.at(-1), move, false);
}

describe("replyKind", () => {
  test.each([
    ["a mating move", { ...middlegame, mates: true, legalMoves: 1, recapture: true, converting: true }, "mating"],
    ["an only move", { ...middlegame, legalMoves: 1, converting: true, moveNumber: 1 }, "obvious"],
    ["a recapture", { ...middlegame, recapture: true, converting: true, moveNumber: 1 }, "obvious"],
    ["a move in conversion", { ...middlegame, converting: true, moveNumber: 1, phase: 4 }, "converting"],
    ["move 6", { ...middlegame, moveNumber: 6, phase: 4 }, "opening"],
    ["move 7", { ...middlegame, moveNumber: 7 }, "middlegame"],
    ["a move at material phase 9", { ...middlegame, phase: 9 }, "middlegame"],
    ["a move at material phase 8", { ...middlegame, phase: 8 }, "ending"],
  ] as const satisfies readonly (readonly [string, ReplyFacts, ReplyKind])[])("calls %s %s", (_, facts, kind) => {
    expect(replyKind(facts)).toBe(kind);
  });
});

describe("replyFacts", () => {
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const queenAndRookUp = "8/8/4k3/8/8/8/8/Q2RK3 w - - 0 1";
  const blackQueenAndRookUp = "q2rk3/8/8/8/8/4K3/8/8 b - - 0 1";

  test("reads the move number, the material phase and the legal moves of the position Stone moves in", () => {
    const facts = factsAt("club", start, ["e2e4", "e7e5", "g1f3", "b8c6"], "f1b5");
    expect(facts).toEqual({ ...middlegame, moveNumber: 3, phase: 24, legalMoves: 27 });
    expect(factsAt("club", "8/8/4k3/8/8/8/8/Q2RK3 w - - 0 41", [], "a1a8")).toMatchObject({ moveNumber: 41, phase: 6 });
  });

  test("sees a recapture and a mate", () => {
    expect(factsAt("club", start, ["e2e4", "d7d5", "e4d5"], "d8d5").recapture).toBe(true);
    expect(factsAt("club", start, ["f2f3", "e7e5", "g2g4"], "d8h4").mates).toBe(true);
    expect(factsAt("club", start, ["e2e4", "f7f5", "d2d4", "e7e6"], "d1h5").mates).toBe(false);
  });

  test.each([
    ["beginner", true],
    ["casual", true],
    ["club", false],
    ["strongClub", false],
    ["full", false],
  ] as const)("marks %s as converting a won ending: %s", (level, converting) => {
    expect(factsAt(level, queenAndRookUp, [], "a1a8").converting).toBe(converting);
    expect(factsAt(level, blackQueenAndRookUp, [], "a8a1").converting).toBe(converting);
  });
});

describe("replyDelayMs", () => {
  test.each(
    pacedLevels.flatMap((level) =>
      (
        [
          ["opening", { ...middlegame, moveNumber: 1 }, 1_000, 2_000],
          ["middlegame", middlegame, 2_000, 5_000],
          ["ending", { ...middlegame, phase: 8 }, 1_000, 2_500],
          ["obvious", { ...middlegame, legalMoves: 1 }, 500, 1_000],
          ["mating", { ...middlegame, mates: true }, 1_000, 2_000],
          ["converting", { ...middlegame, converting: true }, 1_000, 1_500],
        ] as const
      ).map(([kind, facts, low, high]) => [level, kind, facts, low, high] as const),
    ),
  )("waits %s's %s reply from its band's low end at random 0 to its high end", (level, _, facts, low, high) => {
    const strength = levelStrengths[level];
    expect(replyDelayMs(strength, facts, instant, 0)).toBe(low);
    expect(replyDelayMs(strength, facts, instant, 0.5)).toBe((low + high) / 2);
    for (const random of randoms) {
      expect(replyDelayMs(strength, facts, instant, random)).toBeLessThan(high);
    }
  });

  test("tops full strength up to 0.6 s for a searched move and 1 s for a table move, whatever the band", () => {
    for (const random of randoms) {
      expect(replyDelayMs(levelStrengths.full, middlegame, instant, random)).toBe(600);
      expect(replyDelayMs(levelStrengths.full, { ...middlegame, mates: true }, instant, random)).toBe(600);
      expect(replyDelayMs(levelStrengths.full, { ...middlegame, fromTable: true }, instant, random)).toBe(1_000);
    }
    expect(replyDelayMs(levelStrengths.full, middlegame, { ...instant, searchMs: 250 }, 0.5)).toBe(350);
    expect(replyDelayMs(levelStrengths.full, middlegame, { ...instant, searchMs: 3_000 }, 0.5)).toBe(0);
    expect(replyDelayMs(levelStrengths.full, { ...middlegame, fromTable: true }, { ...instant, searchMs: 1 }, 0)).toBe(999);
  });

  test("caps full strength's floor at the same share of its clock", () => {
    const clock = { remainingMs: 8_000, incrementMs: 0 };
    expect(replyDelayMs(levelStrengths.full, { ...middlegame, fromTable: true }, { searchMs: 0, clock }, 0)).toBe(200);
  });

  test("counts the search's own time towards the wait", () => {
    expect(replyDelayMs(levelStrengths.club, middlegame, { ...instant, searchMs: 120 }, 0)).toBe(1_880);
    expect(replyDelayMs(levelStrengths.club, middlegame, { ...instant, searchMs: 6_000 }, 0.5)).toBe(0);
  });

  test("never waits more than a fortieth of Stone's remaining time and 0.8 of its increment", () => {
    const timing = (remainingMs: number, incrementMs: number): ReplyTiming => ({
      searchMs: 0,
      clock: { remainingMs, incrementMs },
    });
    expect(replyDelayMs(levelStrengths.casual, middlegame, timing(40_000, 0), 0.999)).toBe(1_000);
    expect(replyDelayMs(levelStrengths.casual, middlegame, timing(40_000, 1_000), 0.999)).toBe(1_800);
    expect(replyDelayMs(levelStrengths.casual, middlegame, timing(-50, 0), 0.999)).toBe(0);
    expect(replyDelayMs(levelStrengths.casual, middlegame, timing(-4_000, 1_000), 0.999)).toBe(800);
    expect(replyDelayMs(levelStrengths.casual, middlegame, timing(400_000, 0), 0)).toBe(2_000);
  });
});

describe("isRecapture", () => {
  test("sees a capture back on the square the player just captured on", () => {
    const moves = sanMoves(["e4", "d5", "exd5", "Qxd5"]);
    const line = replay(Chess.default(), moves.slice(0, 3));
    expect(isRecapture(line, moves[2], moves[3] ?? moves[0] ?? { from: 0, to: 0 })).toBe(true);
  });

  test("does not count a capture after a quiet move", () => {
    const moves = sanMoves(["e4", "d5", "Nc3", "dxe4"]);
    const line = replay(Chess.default(), moves.slice(0, 3));
    expect(isRecapture(line, moves[2], moves[3] ?? { from: 0, to: 0 })).toBe(false);
  });
});

describe("legalMoveCount", () => {
  test("counts the twenty moves of the starting position", () => {
    expect(legalMoveCount(Chess.default())).toBe(20);
  });
});
