import { INITIAL_FEN } from "chessops/fen";
import { parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import { parseEngineLine, positionCommand } from "./uci";

const stoneInfo = "info depth 12 score cp 34 nodes 181234 nps 1043210 time 173 pv e2e4 e7e5 g1f3";

describe("parseEngineLine", () => {
  test("reads the score of Stone's info line, already from White's view with White to move", () => {
    expect(parseEngineLine(stoneInfo, "white")).toEqual({ kind: "info", score: { kind: "cp", cp: 34 } });
  });

  test("turns a score for Black to move into White's view once, at the boundary", () => {
    expect(parseEngineLine(stoneInfo, "black")).toEqual({ kind: "info", score: { kind: "cp", cp: -34 } });
  });

  test.each([
    ["info depth 9 score mate 3 nodes 5000 nps 1000000 time 5 pv d1h5", "white", { kind: "mate", moves: 3 }],
    ["info depth 9 score mate -2 nodes 5000 nps 1000000 time 5 pv g8f6", "black", { kind: "mate", moves: 2 }],
    ["info depth 9 score mate 4 nodes 5000 nps 1000000 time 5 pv h4e1", "black", { kind: "mate", moves: -4 }],
  ] as const)("reads a mate score: %s with %s to move", (line, turn, score) => {
    expect(parseEngineLine(line, turn)).toEqual({ kind: "info", score });
  });

  test("reads the info line of a root with no legal move, which has no pv", () => {
    expect(parseEngineLine("info depth 1 score cp 0 nodes 1 nps 1000 time 1", "white")).toEqual({
      kind: "info",
      score: { kind: "cp", cp: 0 },
    });
  });

  test.each([
    "info string position rejected: move 1 \"e2e5\": not a legal move",
    "info string score cp 50",
    "info depth 3 score lowerbound 20",
    "info depth 3 score cp",
    "info depth 3 score cp 1.5",
    "info depth 3 nodes 100",
    "uciok",
    "readyok",
    "id name Stone 0.3.0",
    "option name Hash type spin default 16 min 1 max 32768",
    "",
  ])("passes over a line that carries no score or move: %j", (line) => {
    expect(parseEngineLine(line, "white")).toEqual({ kind: "other" });
  });

  test("reads Stone's chosen move", () => {
    expect(parseEngineLine("bestmove g1f3", "white")).toEqual({
      kind: "bestmove",
      move: { from: parseSquare("g1"), to: parseSquare("f3") },
    });
  });

  test("reads a promotion", () => {
    expect(parseEngineLine("bestmove a2a1n", "black")).toEqual({
      kind: "bestmove",
      move: { from: parseSquare("a2"), to: parseSquare("a1"), promotion: "knight" },
    });
  });

  test.each(["bestmove 0000", "bestmove", "bestmove Q@f7", "bestmove e9e4"])(
    "reads %j as a bestmove without a move",
    (line) => {
      expect(parseEngineLine(line, "white")).toEqual({ kind: "bestmove", move: undefined });
    },
  );
});

describe("positionCommand", () => {
  test("sends the starting FEN and every move since, castling as the king's move", () => {
    const moves = [
      { from: parseSquare("e2"), to: parseSquare("e4") },
      { from: parseSquare("e7"), to: parseSquare("e5") },
      { from: parseSquare("e1"), to: parseSquare("g1") },
      { from: parseSquare("b2"), to: parseSquare("a1"), promotion: "queen" as const },
    ];
    expect(positionCommand(INITIAL_FEN, moves)).toBe(`position fen ${INITIAL_FEN} moves e2e4 e7e5 e1g1 b2a1q`);
  });

  test("sends an empty move list before the first move", () => {
    expect(positionCommand(INITIAL_FEN, [])).toBe(`position fen ${INITIAL_FEN} moves`);
  });
});
