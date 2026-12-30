import { describe, expect, test } from "vitest";

import { boardDataProblems, drawnMarks, type BoardData } from "./board";

const kings: BoardData = { fen: "4k3/8/8/8/8/8/4K3/8 b - - 1 1", lastMove: ["e1", "e2"] };

describe("boardDataProblems", () => {
  test("accepts a legal position whose last move fits, with every mark it draws labelled", () => {
    const marked: BoardData = {
      ...kings,
      marks: [
        { square: "e2", shape: "outline" },
        { square: "d3", shape: "hatch" },
      ],
      arrows: [{ from: "e8", to: "e7" }],
      key: [
        { mark: "outline", label: "king" },
        { mark: "hatch", label: "square it guards" },
        { mark: "arrow", label: "a reply" },
      ],
    };
    expect(boardDataProblems(marked)).toEqual([]);
    expect(drawnMarks(marked)).toEqual(["outline", "hatch", "arrow"]);
  });

  test("refuses an illegal position", () => {
    expect(boardDataProblems({ fen: "8/8/8/8/8/8/8/8 w - - 0 1" })).toEqual(["is not a legal position"]);
  });

  test("refuses a last move that could not have led to the position", () => {
    expect(boardDataProblems({ ...kings, lastMove: ["e7", "e8"] })).toEqual([
      "has a last move that does not lead to its position",
    ]);
  });

  test("refuses a square that does not exist, as data read from a file might name", () => {
    const board = { ...kings, marks: [{ square: "i9", shape: "dot" }], key: [{ mark: "dot", label: "x" }] } as unknown as BoardData;
    expect(boardDataProblems(board)).toEqual(["names a square that does not exist: i9"]);
  });

  test("needs a key label for every kind of mark drawn, and no label for one not drawn", () => {
    const board: BoardData = {
      ...kings,
      marks: [{ square: "e2", shape: "corner" }],
      key: [
        { mark: "dot", label: "attacked square" },
        { mark: "dot", label: "again" },
        { mark: "arrow", label: " " },
      ],
    };
    expect(boardDataProblems(board)).toEqual([
      "draws corner marks with no label in its key",
      "has a key label for dot, which it does not draw",
      "has a key label for dot, which it does not draw",
      "has a key label for arrow, which it does not draw",
      "labels dot twice in its key",
      "has an empty key label",
    ]);
  });
});
