import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import type { NormalMove } from "chessops/types";
import { makeUci, parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import { repetitionKey, replay } from "@/game/rules";

import { levelOrder } from "./levels";
import { nodeKey, tableMoves, type TableNode } from "./opening-table";
import {
  gamePly,
  openingMove,
  openingPositions,
  pickUniform,
  tableCandidates,
  tablePlies,
  type TablePositions,
} from "./opening-variety";
import { seededRandom } from "./random";

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

const e2e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const e7e5 = { from: parseSquare("e7"), to: parseSquare("e5") };
const g1f3 = { from: parseSquare("g1"), to: parseSquare("f3") };
const d2d4 = { from: parseSquare("d2"), to: parseSquare("d4") };

function after(moves: readonly NormalMove[]): Chess {
  return replay(Chess.default(), moves).current;
}

function shippedNode(moves: readonly NormalMove[]): TableNode {
  const node = openingPositions.get(nodeKey(moves));
  if (node === undefined) {
    throw new Error(`the shipped table lacks ${moves.map(makeUci).join(" ")}`);
  }
  return node;
}

describe("gamePly", () => {
  test.each([
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 0],
    ["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", 1],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 4", 6],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 4", 7],
  ])("counts %s as game ply %i, from the FEN's move number", (fen, ply) => {
    expect(gamePly(position(fen))).toBe(ply);
  });
});

describe("the shipped opening table", () => {
  test("parses into the start position and the 20 positions after White's first moves", () => {
    expect(openingPositions.size).toBe(21);
  });
});

describe("tableCandidates", () => {
  test.each(levelOrder)("gives %s the table's moves within its window at the start position", (level) => {
    const expected = tableMoves(shippedNode([]), level).map((entry) => entry.move);
    expect(expected.length).toBeGreaterThan(0);
    expect(tableCandidates(openingPositions, Chess.default(), level)).toEqual(expected);
  });

  test.each(levelOrder)("gives %s the table's replies to 1.e4 as Black", (level) => {
    const expected = tableMoves(shippedNode([e2e4]), level).map((entry) => entry.move);
    expect(tableCandidates(openingPositions, after([e2e4]), level)).toEqual(expected);
  });

  test("varies only the first two plies: nothing after 1.e4 e5", () => {
    expect(tablePlies).toBe(2);
    expect(tableCandidates(openingPositions, after([e2e4, e7e5]), "club")).toEqual([]);
  });

  test("gives nothing when the start position returns later, though its key is in the table", () => {
    const g8f6 = { from: parseSquare("g8"), to: parseSquare("f6") };
    const f3g1 = { from: parseSquare("f3"), to: parseSquare("g1") };
    const f6g8 = { from: parseSquare("f6"), to: parseSquare("g8") };
    const back = after([g1f3, g8f6, f3g1, f6g8]);
    expect(repetitionKey(back)).toBe(repetitionKey(Chess.default()));
    expect(tableCandidates(openingPositions, back, "club")).toEqual([]);
  });

  test("gives nothing off the table, and nothing where a node keeps no move for the level", () => {
    const narrow: TablePositions = new Map([
      [nodeKey([]), { path: [], moves: [{ move: d2d4, loss: 30, stoneCp: 0, nodes: 1_000_000 }] }],
    ]);
    expect(tableCandidates(narrow, Chess.default(), "full")).toEqual([]);
    expect(tableCandidates(narrow, Chess.default(), "club")).toEqual([d2d4]);
    expect(tableCandidates(narrow, after([e2e4]), "club")).toEqual([]);
  });
});

describe("pickUniform", () => {
  const items = ["a", "b", "c", "d"] as const;

  test.each([
    [0, "a"],
    [0.2499, "a"],
    [0.25, "b"],
    [0.74, "c"],
    [0.9999, "d"],
  ])("maps a draw of %f to %s, one quarter each", (draw, item) => {
    expect(pickUniform(items, draw)).toBe(item);
  });

  test("picks each item about equally often from the play random source", () => {
    const random = seededRandom(7);
    const counts = new Map<string, number>();
    for (let draw = 0; draw < 4000; draw += 1) {
      const item = pickUniform(items, random());
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    expect([...counts.values()].every((count) => count > 900 && count < 1100)).toBe(true);
  });
});

describe("openingMove", () => {
  test("draws once among the candidates", () => {
    let draws = 0;
    const move = openingMove([e2e4, d2d4], () => {
      draws += 1;
      return 0.6;
    });
    expect([move, draws]).toEqual([d2d4, 1]);
  });

  test("has no move and draws nothing off the table", () => {
    let draws = 0;
    const move = openingMove([], () => {
      draws += 1;
      return 0;
    });
    expect([move, draws]).toEqual([undefined, 0]);
  });
});
