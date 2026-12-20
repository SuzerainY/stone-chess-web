import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { boardMove, legalMoveFromText, legalMoves, legalUciMove, legalUciMoves, needsPromotion } from "./moves";

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

const castling = position("r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1");
const promoting = position("8/4P1k1/8/8/8/8/6K1/R7 w - - 0 1");

describe("boardMove", () => {
  test.each([
    ["e1", "h1", "e1g1"],
    ["e1", "g1", "e1g1"],
    ["e1", "a1", "e1c1"],
    ["e1", "c1", "e1c1"],
    ["a1", "b1", "a1b1"],
  ] as const)("writes the board's %s-%s as Stone's %s", (from, to, uci) => {
    expect(makeUci(boardMove(castling, from, to))).toBe(uci);
  });

  test("carries the promotion the player picked", () => {
    expect(makeUci(boardMove(promoting, "e7", "e8", "knight"))).toBe("e7e8n");
  });
});

describe("legalMoves", () => {
  test("lists the twenty moves of the start position", () => {
    expect(legalMoves(Chess.default())).toHaveLength(20);
  });

  test("writes castling as Stone does, king to its castled square", () => {
    const ucis = legalMoves(castling).map(makeUci);
    expect(ucis).toEqual(expect.arrayContaining(["e1g1", "e1c1"]));
    expect(ucis).not.toEqual(expect.arrayContaining(["e1h1"]));
  });

  test("lists each promotion piece as its own move", () => {
    const ucis = legalMoves(promoting).map(makeUci);
    expect(ucis).toEqual(expect.arrayContaining(["e7e8q", "e7e8r", "e7e8b", "e7e8n"]));
    expect(ucis).not.toContain("e7e8");
  });
});

describe("needsPromotion", () => {
  test("asks for a piece when a pawn reaches the last rank", () => {
    expect(needsPromotion(promoting, "e7", "e8")).toBe(true);
  });

  test("does not ask when another piece reaches the last rank", () => {
    expect(needsPromotion(promoting, "a1", "a8")).toBe(false);
  });
});

describe("legalMoveFromText", () => {
  test.each([
    [Chess.default(), "Nf3", "g1f3"],
    [Chess.default(), " e4 ", "e2e4"],
    [Chess.default(), "g1f3", "g1f3"],
    [Chess.default(), "G1F3", "g1f3"],
    [castling, "O-O", "e1g1"],
    [castling, "O-O-O", "e1c1"],
    [castling, "e1g1", "e1g1"],
    [promoting, "e8=Q", "e7e8q"],
    [promoting, "e8=N", "e7e8n"],
    [promoting, "e7e8r", "e7e8r"],
  ] as const)("reads a typed move: %#, %j", (start, text, uci) => {
    const move = legalMoveFromText(start, text);
    expect(move === undefined ? undefined : makeUci(move)).toBe(uci);
  });

  test.each([
    [Chess.default(), "Ke2"],
    [Chess.default(), "e5"],
    [Chess.default(), "e2e5"],
    [Chess.default(), "hello"],
    [Chess.default(), ""],
    [promoting, "e7e8"],
  ] as const)("rejects a move that is not legal or not a move: %#, %j", (start, text) => {
    expect(legalMoveFromText(start, text)).toBeUndefined();
  });
});

describe("legalUciMove", () => {
  test.each([
    [Chess.default(), "g1f3"],
    [castling, "e1g1"],
    [castling, "e1c1"],
    [promoting, "e7e8n"],
  ] as const)("reads a legal move written as Stone writes it: %#, %j", (start, text) => {
    const move = legalUciMove(start, text);
    expect(move === undefined ? undefined : makeUci(move)).toBe(text);
  });

  test.each([
    [Chess.default(), "Nf3"],
    [Chess.default(), "G1F3"],
    [Chess.default(), " g1f3"],
    [Chess.default(), "e2e5"],
    [castling, "e1h1"],
    [promoting, "e7e8"],
    [Chess.default(), "P@e4"],
  ] as const)("refuses anything but one legal move in Stone's own spelling: %#, %j", (start, text) => {
    expect(legalUciMove(start, text)).toBeUndefined();
  });
});

describe("legalUciMoves", () => {
  test("reads a line of moves, each legal where it is played, without changing the start", () => {
    const start = Chess.default();
    const moves = legalUciMoves(start, ["e2e4", "e7e5", "g1f3"]);
    expect(moves?.map(makeUci)).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(start.fullmoves).toBe(1);
    expect(start.turn).toBe("white");
  });

  test.each([[["e2e4", "e2e4"]], [["e2e4", "e7e5", "e1g1"]], [["Nf3"]]])(
    "refuses a line with any move that is not legal: %j",
    (tokens) => {
      expect(legalUciMoves(Chess.default(), tokens)).toBeUndefined();
    },
  );
});
