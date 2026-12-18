import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { makeUci, parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import { replay } from "@/game/rules";

import {
  gamePly,
  inOpening,
  pickOpeningMove,
  rootMoves,
  rootScoring,
  varietyGo,
  varietyPlies,
} from "./opening-variety";

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

const e2e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const d2d4 = { from: parseSquare("d2"), to: parseSquare("d4") };
const g1f3 = { from: parseSquare("g1"), to: parseSquare("f3") };

describe("the opening", () => {
  test.each([
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 0],
    ["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", 1],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 4", 6],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 4", 7],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 5", 8],
  ])("counts %s as game ply %i, from the FEN's move number", (fen, ply) => {
    expect(gamePly(position(fen))).toBe(ply);
    expect(inOpening(position(fen))).toBe(ply < varietyPlies);
  });
});

describe("varietyGo", () => {
  test("scores each root move at a node-limited level's own limit", () => {
    expect(varietyGo({ kind: "nodeLimit", nodes: 400 })).toBe("go nodes 400");
  });

  test("scores each root move to a fixed depth at full strength, with a node cap so a phone stays quick", () => {
    expect(varietyGo({ kind: "full" })).toMatch(/^go depth \d+ nodes \d+$/);
  });
});

describe("rootMoves", () => {
  test("gives every legal move with the line after it, for scoring and rule checks", () => {
    const line = replay(Chess.default(), [e2e4]);
    const roots = rootMoves(line);
    expect(roots).toHaveLength(20);
    expect(roots.every((root) => root.after.positions.length === 3 && root.after.current.turn === "white")).toBe(true);
  });
});

describe("rootScoring", () => {
  test("scores a root move from the mover's side, though the search ran for the opponent", () => {
    expect(rootScoring({ kind: "move", move: e2e4, score: { kind: "cp", cp: -35 } }, "white")).toEqual({
      kind: "scored",
      cp: -35,
    });
    expect(rootScoring({ kind: "move", move: e2e4, score: { kind: "cp", cp: -35 } }, "black")).toEqual({
      kind: "scored",
      cp: 35,
    });
  });

  test("passes on a cancelled or failed search, and fails a move given without a score", () => {
    expect(rootScoring({ kind: "cancelled" }, "white")).toEqual({ kind: "cancelled" });
    expect(rootScoring({ kind: "failed" }, "white")).toEqual({ kind: "failed" });
    expect(rootScoring({ kind: "move", move: e2e4, score: undefined }, "white")).toEqual({ kind: "failed" });
  });
});

describe("pickOpeningMove", () => {
  test("varies among moves within the window of the best, never a worse one", () => {
    const scored = [
      { move: e2e4, cp: 30 },
      { move: d2d4, cp: 18 },
      { move: g1f3, cp: -5 },
    ];
    const picks = new Set([0, 0.25, 0.5, 0.75, 0.999].map((random) => makeUci(pickOpeningMove(scored, random) ?? e2e4)));
    expect(picks).toEqual(new Set(["e2e4", "d2d4"]));
  });

  test("has nothing to pick from no moves", () => {
    expect(pickOpeningMove([], 0.5)).toBeUndefined();
  });

  test("replays the same choice from the same draw", () => {
    const scored = [
      { move: e2e4, cp: 10 },
      { move: d2d4, cp: 10 },
    ];
    expect(pickOpeningMove(scored, 0.3)).toEqual(pickOpeningMove(scored, 0.3));
  });
});
