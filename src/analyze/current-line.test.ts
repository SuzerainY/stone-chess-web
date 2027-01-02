import { expect, test } from "vitest";

import { importText } from "@/game/import";

import { currentLine } from "./current-line";

test("the current line runs through the position on the board to the end of its first moves", () => {
  const imported = importText("1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6) 2... d6) 2. Nf3 *");
  if (imported.kind === "error") {
    throw new Error(imported.problem);
  }
  const { tree } = imported.game;
  expect(currentLine(tree, [])).toEqual([0, 0, 0]);
  expect(currentLine(tree, [0, 1])).toEqual([0, 1, 0, 0]);
  expect(currentLine(tree, [0, 1, 1])).toEqual([0, 1, 1, 0]);
  expect(currentLine(tree, [0, 0, 0])).toEqual([0, 0, 0]);
});
