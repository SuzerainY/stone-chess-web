import { Chess } from "chessops/chess";
import { parseSan } from "chessops/san";
import { isNormal, type NormalMove } from "chessops/types";
import { describe, expect, test } from "vitest";

import { legalMoveCount } from "@/game/moves";
import { replay } from "@/game/rules";

import { isRecapture, replyDelayMs, type ReplyFacts, type ReplyTiming } from "./pacing";

const instant: ReplyTiming = { searchMs: 0, stoneRemainingMs: undefined, topUpOnly: false };
const ordinary: ReplyFacts = { legalMoves: 25, recapture: false, scoreGapCp: undefined };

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

describe("replyDelayMs", () => {
  test("stays between 0.6 and 1.5 seconds for an ordinary move", () => {
    for (const random of [0, 0.25, 0.5, 0.75, 0.999]) {
      for (const legalMoves of [2, 10, 25, 40, 60]) {
        const delay = replyDelayMs({ ...ordinary, legalMoves }, instant, random);
        expect(delay).toBeGreaterThanOrEqual(600);
        expect(delay).toBeLessThanOrEqual(1500);
      }
    }
  });

  test("varies with chance", () => {
    expect(replyDelayMs(ordinary, instant, 0.9)).toBeGreaterThan(replyDelayMs(ordinary, instant, 0.1));
  });

  test("takes longer with more legal moves", () => {
    const few = replyDelayMs({ ...ordinary, legalMoves: 8 }, instant, 0.5);
    const many = replyDelayMs({ ...ordinary, legalMoves: 45 }, instant, 0.5);
    expect(many).toBeGreaterThan(few);
  });

  test("takes longer when the top scores are close", () => {
    const close = replyDelayMs({ ...ordinary, scoreGapCp: 5 }, instant, 0.5);
    const apart = replyDelayMs({ ...ordinary, scoreGapCp: 80 }, instant, 0.5);
    expect(close).toBeGreaterThan(apart);
  });

  test.each([
    ["an only move", { ...ordinary, legalMoves: 1 }],
    ["a recapture", { ...ordinary, recapture: true }],
    ["a move that clearly stands out", { ...ordinary, scoreGapCp: 250 }],
  ])("answers %s in about 0.3 seconds", (_name, facts) => {
    expect(replyDelayMs(facts, instant, 0.99)).toBe(300);
  });

  test("counts the search's own time towards the delay", () => {
    expect(replyDelayMs({ ...ordinary, legalMoves: 1 }, { ...instant, searchMs: 120 }, 0)).toBe(180);
    expect(replyDelayMs(ordinary, { ...instant, searchMs: 5_000 }, 0.5)).toBe(0);
  });

  test("never waits more than a fortieth of Stone's remaining time", () => {
    expect(replyDelayMs(ordinary, { ...instant, stoneRemainingMs: 8_000 }, 0.99)).toBe(200);
    expect(replyDelayMs(ordinary, { ...instant, stoneRemainingMs: -50 }, 0.99)).toBe(0);
  });

  test("only tops a timed full-strength search up to the minimum", () => {
    const timing: ReplyTiming = { searchMs: 250, stoneRemainingMs: 120_000, topUpOnly: true };
    expect(replyDelayMs(ordinary, timing, 0.99)).toBe(350);
    expect(replyDelayMs(ordinary, { ...timing, searchMs: 900 }, 0.99)).toBe(0);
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
