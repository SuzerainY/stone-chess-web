import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal, type NormalMove } from "chessops/types";
import { describe, expect, test } from "vitest";

import { extend, repetitionKey, replay, ruleEnd, timeoutEnd, type Line } from "./rules";

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

function sanMoves(start: Chess, sans: readonly string[]): NormalMove[] {
  const current = start.clone();
  return sans.map((san) => {
    const move = parseSan(current, san);
    if (move === undefined || !isNormal(move)) {
      throw new Error(`illegal test move ${san}`);
    }
    current.play(move);
    return move;
  });
}

function lineOf(start: Chess, sans: readonly string[]): Line {
  return replay(start, sanMoves(start, sans));
}

describe("replay", () => {
  test("keeps every position from the start, leaving the start untouched", () => {
    const start = Chess.default();
    const line = lineOf(start, ["e4", "e5", "Nf3"]);
    expect(line.positions).toHaveLength(4);
    expect(line.positions[0]).toBe(start);
    expect(start.fullmoves).toBe(1);
    expect(line.current).toBe(line.positions[3]);
    expect(line.current.turn).toBe("black");
  });
});

describe("extend", () => {
  test("adds one move to a line, leaving the line it extends untouched", () => {
    const line = lineOf(Chess.default(), ["e4", "e5"]);
    const [move] = sanMoves(line.current, ["Nf3"]);
    if (move === undefined) {
      throw new Error("no test move");
    }
    const extended = extend(line, move);
    expect(extended.positions).toHaveLength(4);
    expect(extended.positions.slice(0, 3)).toEqual(line.positions);
    expect(line.positions).toHaveLength(3);
    expect(line.current.turn).toBe("white");
    expect(extended.current.turn).toBe("black");
  });
});

describe("ruleEnd", () => {
  test("ends a game by checkmate, for the side that gave it", () => {
    expect(ruleEnd(lineOf(Chess.default(), ["f3", "e5", "g4", "Qh4#"]))).toEqual({
      reason: "checkmate",
      winner: "black",
    });
  });

  test("lets a game go on when nothing has ended it", () => {
    expect(ruleEnd(lineOf(Chess.default(), ["e4", "e5"]))).toBeUndefined();
  });

  test("claims stalemate", () => {
    expect(ruleEnd(lineOf(position("7k/5Q2/8/6K1/8/8/8/8 w - - 0 1"), ["Kg6"]))).toEqual({
      reason: "stalemate",
      winner: undefined,
    });
  });

  test.each([
    ["kings only", "8/8/4k3/8/8/3K4/8/8 w - - 0 1"],
    ["king and knight against king", "8/8/4k3/8/8/3K4/8/6N1 w - - 0 1"],
    ["bishops on the same colour", "8/8/4k3/8/8/3K3b/8/5B2 w - - 0 1"],
  ])("claims insufficient material with %s", (_name, fen) => {
    const start = position(fen);
    expect(ruleEnd({ positions: [start], current: start })).toEqual({
      reason: "insufficientMaterial",
      winner: undefined,
    });
  });

  test("does not claim insufficient material while a rook can still mate", () => {
    const start = position("8/8/4k3/8/8/3K4/8/R7 w - - 0 1");
    expect(ruleEnd({ positions: [start], current: start })).toBeUndefined();
  });

  test("claims the 50-move rule on the hundredth halfmove without a capture or pawn move", () => {
    expect(ruleEnd(lineOf(position("8/8/4k3/8/8/3K4/8/R7 w - - 98 80"), ["Ra2"]))).toBeUndefined();
    expect(ruleEnd(lineOf(position("8/8/4k3/8/8/3K4/8/R7 w - - 99 80"), ["Ra2"]))).toEqual({
      reason: "fiftyMoves",
      winner: undefined,
    });
  });

  test("gives checkmate on the hundredth halfmove precedence over the 50-move rule", () => {
    expect(ruleEnd(lineOf(position("7k/8/6K1/8/8/8/8/R7 w - - 99 80"), ["Ra8#"]))).toEqual({
      reason: "checkmate",
      winner: "white",
    });
  });

  test("claims threefold repetition on the third occurrence, not the second", () => {
    const shuffle = ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"];
    expect(ruleEnd(lineOf(Chess.default(), shuffle.slice(0, 4)))).toBeUndefined();
    expect(ruleEnd(lineOf(Chess.default(), shuffle.slice(0, 7)))).toBeUndefined();
    expect(ruleEnd(lineOf(Chess.default(), shuffle))).toEqual({ reason: "threefold", winner: undefined });
  });

  test("does not count a position with different castling rights as a repetition", () => {
    const line = lineOf(Chess.default(), ["Nf3", "Nf6", "Rg1", "Ng8", "Rh1", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]);
    expect(ruleEnd(line)).toBeUndefined();
  });
});

describe("repetitionKey", () => {
  test("leaves out an en passant square no pawn can use, as FIDE's rule does", () => {
    const afterE4 = lineOf(Chess.default(), ["e4"]).current;
    expect(repetitionKey(afterE4)).toBe("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -");
  });

  test("keeps an en passant square a pawn can use", () => {
    const line = lineOf(Chess.default(), ["e4", "a6", "e5", "d5"]);
    expect(repetitionKey(line.current)).toBe("rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6");
  });
});

describe("timeoutEnd", () => {
  test("gives the game to the opponent of the side whose time ran out", () => {
    expect(timeoutEnd(position("8/8/4k3/8/8/3K4/8/r7 w - - 0 1"), "white")).toEqual({
      reason: "timeout",
      winner: "black",
    });
  });

  test("draws when the opponent has no way to checkmate", () => {
    expect(timeoutEnd(position("8/8/4k3/8/8/3K4/8/R7 w - - 0 1"), "white")).toEqual({
      reason: "timeout",
      winner: undefined,
    });
  });
});
