import { describe, expect, test } from "vitest";

import { promotionRoles } from "@/game/moves";

import { promotionChoiceOrder, promotionColumn } from "./promotion-column";

describe("promotionColumn", () => {
  test("offers queen, knight, rook and bishop, in Lichess's order", () => {
    expect(promotionColumn("e8", "white", "white").map((choice) => choice.role)).toEqual([
      "queen",
      "knight",
      "rook",
      "bishop",
    ]);
  });

  test("offers every promotion role exactly once", () => {
    expect([...promotionChoiceOrder].sort()).toEqual([...promotionRoles].sort());
  });

  test("runs down from rank 8 at the top for White on a board oriented for White", () => {
    expect(promotionColumn("e8", "white", "white")).toEqual([
      { role: "queen", square: "e8", column: 4, row: 0 },
      { role: "knight", square: "e7", column: 4, row: 1 },
      { role: "rook", square: "e6", column: 4, row: 2 },
      { role: "bishop", square: "e5", column: 4, row: 3 },
    ]);
  });

  test("runs down from rank 1 at the top for Black on a board oriented for Black", () => {
    expect(promotionColumn("e1", "black", "black")).toEqual([
      { role: "queen", square: "e1", column: 3, row: 0 },
      { role: "knight", square: "e2", column: 3, row: 1 },
      { role: "rook", square: "e3", column: 3, row: 2 },
      { role: "bishop", square: "e4", column: 3, row: 3 },
    ]);
  });

  test("runs up from the bottom when the board is oriented for the other side", () => {
    expect(promotionColumn("b8", "white", "black")).toEqual([
      { role: "queen", square: "b8", column: 6, row: 7 },
      { role: "knight", square: "b7", column: 6, row: 6 },
      { role: "rook", square: "b6", column: 6, row: 5 },
      { role: "bishop", square: "b5", column: 6, row: 4 },
    ]);
    expect(promotionColumn("g1", "black", "white")).toEqual([
      { role: "queen", square: "g1", column: 6, row: 7 },
      { role: "knight", square: "g2", column: 6, row: 6 },
      { role: "rook", square: "g3", column: 6, row: 5 },
      { role: "bishop", square: "g4", column: 6, row: 4 },
    ]);
  });

  test.each([
    ["a8", "white", "white", 0],
    ["h8", "white", "white", 7],
    ["a1", "black", "black", 7],
    ["h1", "black", "black", 0],
  ] as const)("puts the column for %s (%s, board for %s) in screen column %i", (to, color, orientation, column) => {
    expect(promotionColumn(to, color, orientation).map((choice) => choice.column)).toEqual([
      column,
      column,
      column,
      column,
    ]);
  });
});
