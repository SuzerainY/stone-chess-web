import { describe, expect, test } from "vitest";

import { parseTypeExamples } from "./type-examples";

const board = {
  type: "outpost",
  role: "near-miss",
  fails: "no enemy pawn can attack it",
  fen: "4k3/8/8/4N3/8/8/8/4K3 w - - 0 1",
  lastMove: ["d3", "e5"],
  game: { id: "24831a 30", ply: 30 },
  seed: "seed",
  drawIndex: 0,
  types: [],
  candidate: [
    {
      side: "white",
      numbers: [{ what: "phase", value: 1, max: 8 }],
      squares: [{ role: "knight", squares: ["e5"], piece: "knight", from: "d3" }],
      moves: [{ piece: "knight", from: "d3", to: "e5" }],
      facts: ["a fact"],
    },
  ],
};

const examples = {
  list: "position-types 2.0.0",
  fingerprint: "f",
  corpusSha256: "c",
  gamesSha256: "g",
  seedPatterns: ["{type}"],
  drawCommit: "d",
  boards: [board],
  noCandidates: [],
};

const withBoard = (change: Readonly<Record<string, unknown>>) => ({ ...examples, boards: [{ ...board, ...change }] });

const withPart = (change: Readonly<Record<string, unknown>>) => withBoard({ candidate: [{ ...board.candidate[0], ...change }] });

describe("parseTypeExamples", () => {
  test("reads a file whose every field has its type, keeping fields it does not use", () => {
    expect(parseTypeExamples(examples)).toEqual(examples);
  });

  test("reads a board with none of its optional fields", () => {
    const plain = { ...board, role: "member", fails: undefined, lastMove: undefined, candidate: undefined };
    expect(parseTypeExamples(JSON.parse(JSON.stringify({ ...examples, boards: [plain] })))).toBeDefined();
  });

  test.each([
    ["a file that is not an object", []],
    ["a file with no boards", { ...examples, boards: undefined }],
    ["a missing draw commit", { ...examples, drawCommit: undefined }],
    ["an unknown board role", withBoard({ role: "example" })],
    ["a last move of one square", withBoard({ lastMove: ["e5"] })],
    ["a square off the board", withBoard({ lastMove: ["d3", "e9"] })],
    ["a game ply that is not a number", withBoard({ game: { id: "x", ply: "30" } })],
    ["a side that is not a colour", withPart({ side: "red" })],
    ["a number with no value", withPart({ numbers: [{ what: "phase" }] })],
    ["marked squares that are not squares", withPart({ squares: [{ role: "knight", squares: ["z1"] }] })],
    ["a move with no piece", withPart({ moves: [{ from: "d3", to: "e5" }] })],
    ["a fact that is not text", withPart({ facts: [1] })],
  ])("refuses %s", (_, value) => {
    expect(parseTypeExamples(value)).toBeUndefined();
  });
});
