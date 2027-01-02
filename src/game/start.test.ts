import { INITIAL_FEN, makeFen } from "chessops/fen";
import { describe, expect, test } from "vitest";

import { parsePosition, parseStartPosition } from "./start";

describe("parseStartPosition", () => {
  test("accepts the standard start, ignoring surrounding spaces", () => {
    const start = parseStartPosition(`  ${INITIAL_FEN}\n`);
    expect(start.kind === "ok" ? makeFen(start.position.toSetup()) : start.problem).toBe(INITIAL_FEN);
  });

  test("writes Shredder castling letters in the standard KQkq form Stone reads", () => {
    const start = parseStartPosition("r3k2r/8/8/8/8/8/8/R3K2R w HAha - 0 1");
    expect(start.kind === "ok" ? makeFen(start.position.toSetup()) : start.problem).toBe(
      "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    );
  });

  test("drops an en passant square no pawn can use", () => {
    const start = parseStartPosition("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1");
    expect(start.kind === "ok" ? makeFen(start.position.toSetup()) : start.problem).toBe(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    );
  });

  test.each([
    ["not a FEN", "format"],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1", "format"],
    ["8/8/8/8/8/8/8/8 w - - 0 1", "illegal"],
    ["4k3/8/8/8/8/8/8/r3K2r w - - 0 1", "illegal"],
    ["4k3/8/8/8/8/8/4R3/4K3 w - - 0 1", "illegal"],
    ["4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1", "illegal"],
    ["rk5r/8/8/8/8/8/8/RK5R w KQkq - 0 1", "chess960"],
    ["7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", "gameOver"],
    ["8/8/4k3/8/8/3K4/8/8 w - - 0 1", "gameOver"],
    ["8/8/4k3/8/8/3K4/8/R7 w - - 100 80", "gameOver"],
  ] as const)("rejects %j as %s", (fen, problem) => {
    expect(parseStartPosition(fen)).toEqual({ kind: "error", problem });
  });
});

describe("parsePosition", () => {
  test.each([
    ["stalemate", "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"],
    ["checkmate", "R5k1/5ppp/8/8/8/8/8/6K1 b - - 1 1"],
    ["bare kings", "8/8/4k3/8/8/3K4/8/8 w - - 0 1"],
    ["a halfmove clock at 100", "8/8/4k3/8/8/3K4/8/R7 w - - 100 80"],
  ])("accepts a finished position: %s", (_name, fen) => {
    const parsed = parsePosition(fen);
    expect(parsed.kind === "ok" ? makeFen(parsed.position.toSetup()) : parsed.problem).toBe(fen);
  });

  test.each([
    ["not a FEN", "format"],
    ["8/8/8/8/8/8/8/8 w - - 0 1", "illegal"],
    ["4k3/8/8/8/8/8/8/r3K2r w - - 0 1", "illegal"],
    ["rk5r/8/8/8/8/8/8/RK5R w KQkq - 0 1", "chess960"],
  ] as const)("rejects %j as %s", (fen, problem) => {
    expect(parsePosition(fen)).toEqual({ kind: "error", problem });
  });
});
