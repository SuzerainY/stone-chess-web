import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import type { NormalMove } from "chessops/types";
import { makeUci, parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";
import { replay } from "@/game/rules";

import { mateCp } from "./horizon";
import {
  gamePly,
  inOpening,
  pickOpeningMove,
  rootMoves,
  rootScoring,
  scoreRootMoves,
  varietyFor,
  type ScoredGame,
} from "./opening-variety";

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

const e2e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const d2d4 = { from: parseSquare("d2"), to: parseSquare("d4") };
const g1f3 = { from: parseSquare("g1"), to: parseSquare("f3") };

const clubVariety = varietyFor({ kind: "nodeLimit", nodes: 400 });
const fullVariety = varietyFor({ kind: "full" });

describe("the opening", () => {
  test.each([
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 0],
    ["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", 1],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 4", 6],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 4", 7],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 5", 8],
  ])("counts %s as game ply %i, from the FEN's move number", (fen, ply) => {
    expect(gamePly(position(fen))).toBe(ply);
  });

  test.each([
    [0, true, true],
    [1, true, true],
    [2, true, false],
    [7, true, false],
    [8, false, false],
  ])("at game ply %i, a node-limited level varies: %s, full strength varies: %s", (ply, club, full) => {
    const fen = `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR ${ply % 2 === 0 ? "w" : "b"} KQkq - 0 ${1 + Math.floor(ply / 2)}`;
    expect(inOpening(position(fen), clubVariety)).toBe(club);
    expect(inOpening(position(fen), fullVariety)).toBe(full);
  });
});

describe("varietyFor", () => {
  test("varies a node-limited level's first four moves within 20 cp, scoring each root move at its own limit", () => {
    expect(clubVariety).toEqual({ plies: 8, windowCp: 20, go: "go nodes 400" });
  });

  test("varies only full strength's first move, within 10 cp, scoring each root move to depth 8 with a node cap", () => {
    expect(fullVariety).toEqual({ plies: 2, windowCp: 10, go: "go depth 8 nodes 50000" });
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

const foolsMateMoves: readonly NormalMove[] = [
  { from: parseSquare("f2"), to: parseSquare("f3") },
  { from: parseSquare("e7"), to: parseSquare("e5") },
  { from: parseSquare("g2"), to: parseSquare("g4") },
];
const foolsMate: ScoredGame = {
  fen: INITIAL_FEN,
  moves: foolsMateMoves,
  line: replay(Chess.default(), foolsMateMoves),
};

function fixedCp(position: string): number {
  const last = position.slice(-4);
  const square = (at: number) => parseSquare(last.slice(at, at + 2)) ?? 0;
  return ((square(0) * 64 + square(2)) % 61) - 30;
}

type FakeSearch = {
  readonly requests: SearchRequest[];
  readonly search: (request: SearchRequest) => Promise<SearchOutcome>;
};

function fakeSearch(outcome: (request: SearchRequest, index: number) => SearchOutcome): FakeSearch {
  const requests: SearchRequest[] = [];
  return {
    requests,
    search: (request) => {
      requests.push(request);
      return Promise.resolve(outcome(request, requests.length - 1));
    },
  };
}

function scoredWhite(request: SearchRequest): SearchOutcome {
  return { kind: "move", move: e2e4, score: { kind: "cp", cp: fixedCp(request.position) } };
}

describe("scoreRootMoves", () => {
  test("scores every legal move in legal-move order, searching all but a move that ends the game", async () => {
    const fake = fakeSearch(scoredWhite);
    const roots = rootMoves(foolsMate.line);
    const scores = await scoreRootMoves(fake.search, foolsMate, clubVariety, () => true);
    const searched = roots.filter((root) => makeUci(root.move) !== "d8h4");
    expect(scores).toEqual({
      kind: "scored",
      moves: roots.map((root) => ({
        move: root.move,
        cp: makeUci(root.move) === "d8h4" ? mateCp : 0 - fixedCp(makeUci(root.move)),
      })),
    });
    expect(fake.requests).toEqual(
      searched.map((root) => ({
        position: positionCommand(INITIAL_FEN, [...foolsMateMoves, root.move]),
        go: "go nodes 400",
        rootTurn: "white",
      })),
    );
  });

  test("stops at the first search that fails and passes the failure on", async () => {
    const fake = fakeSearch((request, index) => (index === 2 ? { kind: "failed" } : scoredWhite(request)));
    expect(await scoreRootMoves(fake.search, foolsMate, clubVariety, () => true)).toEqual({ kind: "failed" });
    expect(fake.requests).toHaveLength(3);
  });

  test("searches nothing once the reply is no longer wanted", async () => {
    const fake = fakeSearch(scoredWhite);
    expect(await scoreRootMoves(fake.search, foolsMate, clubVariety, () => false)).toEqual({ kind: "cancelled" });
    expect(fake.requests).toHaveLength(0);
  });
});

describe("pickOpeningMove", () => {
  test("varies among moves within the window of the best, never a worse one", () => {
    const scored = [
      { move: e2e4, cp: 30 },
      { move: d2d4, cp: 18 },
      { move: g1f3, cp: -5 },
    ];
    const picks = new Set(
      [0, 0.25, 0.5, 0.75, 0.999].map((random) => makeUci(pickOpeningMove(scored, clubVariety, random) ?? e2e4)),
    );
    expect(picks).toEqual(new Set(["e2e4", "d2d4"]));
  });

  test("keeps full strength to its narrower window, where a node-limited level would vary more", () => {
    const scored = [
      { move: e2e4, cp: 30 },
      { move: d2d4, cp: 21 },
      { move: g1f3, cp: 15 },
    ];
    const picks = (variety: typeof fullVariety) =>
      new Set([0, 0.25, 0.5, 0.75, 0.999].map((random) => makeUci(pickOpeningMove(scored, variety, random) ?? e2e4)));
    expect(picks(fullVariety)).toEqual(new Set(["e2e4", "d2d4"]));
    expect(picks(clubVariety)).toEqual(new Set(["e2e4", "d2d4", "g1f3"]));
  });

  test("has nothing to pick from no moves", () => {
    expect(pickOpeningMove([], clubVariety, 0.5)).toBeUndefined();
  });

  test("replays the same choice from the same draw", () => {
    const scored = [
      { move: e2e4, cp: 10 },
      { move: d2d4, cp: 10 },
    ];
    expect(pickOpeningMove(scored, clubVariety, 0.3)).toEqual(pickOpeningMove(scored, clubVariety, 0.3));
  });
});
