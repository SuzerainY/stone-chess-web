import { describe, expect, test } from "vitest";

import { positionTypes2 } from "@/content/papers/position-types-list";

import { fixtureBoard, fixtureExamples } from "./testdata/position-types/examples";
import {
  boardMarks,
  contextTypes,
  examplesProblems,
  missingNearMisses,
  positionProblems,
  type TypeBoard,
  type TypeExamples,
  type TypeText,
  typeBits,
  typeEntry,
} from "./type-entry";
import { listedType } from "./type-list";

const nearMissNames = [
  "locked-center",
  "open-center",
  "isolated-queen-pawn",
  "backward-pawn",
  "space-edge",
  "advanced-passer",
  "thin-shield",
  "king-in-center",
  "outpost",
  "safe-checks",
];

const complete = fixtureExamples(nearMissNames);

function withBoards(boards: readonly TypeBoard[]): TypeExamples {
  return { ...complete, boards };
}

function replaced(label: string, change: (board: TypeBoard) => TypeBoard): TypeExamples {
  return withBoards(complete.boards.map((board) => (`${board.type} ${board.role}` === label ? change(board) : board)));
}

describe("examplesProblems", () => {
  test("accepts a full set built from the program's real answers", () => {
    expect(complete.boards).toHaveLength(54);
    expect(examplesProblems(complete, positionTypes2)).toEqual([]);
  });

  test("accepts a set with no near misses yet, and names the ones still missing", () => {
    const members = fixtureExamples([]);
    expect(examplesProblems(members, positionTypes2)).toEqual([]);
    expect(missingNearMisses(members, positionTypes2)).toEqual(nearMissNames);
    expect(missingNearMisses(complete, positionTypes2)).toEqual([]);
  });

  test("refuses examples made for another list or fingerprint", () => {
    expect(examplesProblems({ ...complete, list: "1.0.0" }, positionTypes2)).toEqual([
      "the examples are for list 1.0.0, not 2.0.0",
    ]);
    expect(examplesProblems({ ...complete, fingerprint: "0".repeat(64) }, positionTypes2)).toEqual([
      "the examples have another fingerprint",
    ]);
  });

  test("refuses examples without their hashes, commit or seed patterns", () => {
    expect(
      examplesProblems({ ...complete, corpusSha256: "x", drawCommit: "abc", seedPatterns: [] }, positionTypes2),
    ).toEqual([
      "the examples need their corpus and games hashes",
      "the examples need the draw rule's commit",
      "the examples need their seed patterns",
    ]);
  });

  test("needs one member for every type and one second board where the plan has one", () => {
    const boards = complete.boards.filter((board) => board.type !== "outpost" || board.role !== "member");
    expect(examplesProblems(withBoards(boards), positionTypes2)).toEqual(["outpost needs exactly one member board"]);
    const noSecond = complete.boards.filter((board) => board.role !== "second" || board.type !== "thin-shield");
    expect(examplesProblems(withBoards(noSecond), positionTypes2)).toEqual([
      "thin-shield needs exactly one second board",
    ]);
  });

  test("refuses a second board or near miss the plan does not have", () => {
    const extra = [...complete.boards, fixtureBoard("rook-ending", "near-miss", 99)];
    expect(examplesProblems(withBoards(extra), positionTypes2)).toEqual(["rook-ending has too many near-miss boards"]);
  });

  test("refuses a member without its type or proof", () => {
    const examples = replaced("outpost member", (board) => ({ ...board, types: [], proof: undefined }));
    expect(examplesProblems(examples, positionTypes2)).toEqual([
      "outpost member does not have its type",
      "outpost member has no proof",
    ]);
  });

  test("refuses a near miss that has its type, or a failing clause not quoted from the rule", () => {
    const member = complete.boards.find((board) => board.type === "outpost" && board.role === "member");
    const examples = replaced("outpost near-miss", (board) => ({ ...board, types: member?.types ?? [] }));
    expect(examplesProblems(examples, positionTypes2)).toEqual(["outpost near-miss is a near miss that has the type"]);
    const misquoted = replaced("outpost near-miss", (board) => ({ ...board, fails: "a knight is sad" }));
    expect(examplesProblems(misquoted, positionTypes2)).toEqual([
      "outpost near-miss needs the failing clause, quoted from the rule",
    ]);
  });

  test("gives a branch to second boards only", () => {
    const examples = replaced("outpost member", (board) => ({ ...board, branch: "a branch" }));
    expect(examplesProblems(examples, positionTypes2)).toEqual([
      "outpost member a branch needs a branch only as a second board",
    ]);
  });

  test("lets a near miss carry its candidate's squares, marked like a proof", () => {
    const candidate = [
      {
        side: "white" as const,
        squares: [
          { role: "knight", squares: ["e5" as const] },
          { role: "pawn", squares: ["d4" as const] },
        ],
      },
    ];
    const examples = replaced("outpost near-miss", (board) => ({ ...board, candidate }));
    expect(examplesProblems(examples, positionTypes2)).toEqual([]);
    const board = examples.boards.find((entry) => entry.type === "outpost" && entry.role === "near-miss");
    expect(board === undefined ? [] : boardMarks(board)?.marks).toEqual([
      { square: "e5", shape: "outline", role: "knight" },
      { square: "d4", shape: "corner", role: "pawn" },
    ]);
  });

  test("refuses a candidate on a board that is not a near miss, or one with a role no mark knows", () => {
    const candidate = [{ squares: [{ role: "lonely knight", squares: ["e5" as const] }] }];
    const member = replaced("outpost member", (board) => ({ ...board, candidate: [{ squares: [{ role: "knight", squares: ["e5" as const] }] }] }));
    expect(examplesProblems(member, positionTypes2)).toEqual([
      "outpost member has a candidate, which only a near miss may have",
    ]);
    const unknown = replaced("outpost near-miss", (board) => ({ ...board, candidate }));
    expect(examplesProblems(unknown, positionTypes2)).toEqual([
      "outpost near-miss has a proof role with no mark: lonely knight",
    ]);
  });

  test("accepts a game id that names a branch after its game", () => {
    const branch = replaced("outpost member", (board) => ({ ...board, game: { id: "24831a 30", ply: 98 } }));
    expect(examplesProblems(branch, positionTypes2)).toEqual([]);
    const spaced = replaced("outpost member", (board) => ({ ...board, game: { id: "24831a  30 x", ply: 98 } }));
    expect(examplesProblems(spaced, positionTypes2)).toEqual(["outpost member needs a plain game id and ply"]);
  });

  test("refuses types the list does not hold or out of its order", () => {
    const unknown = replaced("outpost member", (board) => ({ ...board, types: [...board.types, "no-such-type"] }));
    expect(examplesProblems(unknown, positionTypes2)).toEqual(["outpost member names a type the list does not hold"]);
    const reversed = replaced("outpost member", (board) => ({ ...board, types: board.types.toReversed() }));
    expect(examplesProblems(reversed, positionTypes2)).toEqual(["outpost member lists its types out of the list's order"]);
  });

  test("refuses a game id that is not plain", () => {
    const examples = replaced("outpost member", (board) => ({ ...board, game: { id: "a game", ply: -1 } }));
    expect(examplesProblems(examples, positionTypes2)).toEqual(["outpost member needs a plain game id and ply"]);
  });
});

describe("positionProblems", () => {
  const board = fixtureBoard("outpost", "member", 0);

  test("accepts a legal position with a last move that leads to it", () => {
    expect(positionProblems({ ...board, fen: "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1", lastMove: ["d1", "e1"] })).toEqual([]);
  });

  test("refuses an illegal position", () => {
    expect(positionProblems({ ...board, fen: "8/8/8/8/8/8/8/8 w - - 0 1" })).toEqual(["is not a legal position"]);
  });

  test("refuses a last move whose square is still occupied or whose piece is the mover's", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1";
    expect(positionProblems({ ...board, fen, lastMove: ["e2", "e1"] })).toEqual([
      "has a last move that does not lead to its position",
    ]);
    expect(positionProblems({ ...board, fen, lastMove: ["d8", "e8"] })).toEqual([
      "has a last move that does not lead to its position",
    ]);
  });

  test("refuses a side to move in check", () => {
    expect(positionProblems({ ...board, fen: "4k3/8/8/8/8/8/4R3/4K3 b - - 0 1" })).toEqual([
      "has the side to move in check, which no type covers",
    ]);
  });
});

describe("typeEntry", () => {
  test("orders a type's boards member, second, near miss", () => {
    const type = listedType(positionTypes2, "thin-shield");
    const reordered = withBoards(complete.boards.toReversed());
    const entry = type === undefined ? undefined : typeEntry(positionTypes2, reordered, type, {}, []);
    expect(entry?.boards.map((board) => board.role)).toEqual(["member", "second", "near-miss"]);
    expect(entry?.contextNames).toHaveLength(11);
  });

  test("shows the list's notes except the hidden ones and those the paper's text replaces", () => {
    const type = listedType(positionTypes2, "king-in-center");
    const labels = (text: TypeText, hidden: readonly string[]) =>
      type === undefined ? [] : typeEntry(positionTypes2, complete, type, text, hidden)?.notes.map((note) => note.label);
    expect(labels({}, [])).toEqual(["Not covered", "Limits"]);
    expect(labels({ limits: ["A limit."], replacesNotes: ["Limits"] }, [])).toEqual(["Not covered"]);
    expect(labels({}, ["Not covered"])).toEqual(["Limits"]);
  });

  test("carries the paper's caption for each board role", () => {
    const type = listedType(positionTypes2, "outpost");
    const captions = { member: ["The knight."], "near-miss": ["Nearly."] };
    const entry = type === undefined ? undefined : typeEntry(positionTypes2, complete, type, { captions }, []);
    expect(entry?.captions).toEqual(captions);
  });

  test("has no entry for a type without boards", () => {
    const type = listedType(positionTypes2, "outpost");
    const entry = type === undefined ? undefined : typeEntry(positionTypes2, withBoards([]), type, {}, []);
    expect(entry).toBeUndefined();
  });
});

describe("contextTypes", () => {
  test("holds the 11 context types with their member boards only", () => {
    const block = contextTypes(positionTypes2, complete, []);
    expect(block?.types.map((type) => type.bit)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(block?.boards.map((board) => board.type)).toEqual(block?.types.map((type) => type.name));
  });
});

describe("typeBits", () => {
  test("lists all 41 types in bit order", () => {
    expect(typeBits(positionTypes2)?.types.map((type) => type.bit)).toEqual(Array.from({ length: 41 }, (_, at) => at));
  });
});
