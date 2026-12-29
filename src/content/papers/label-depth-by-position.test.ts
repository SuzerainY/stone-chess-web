import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { allSections, type ExampleBoard, type PaperText } from "@/archive/paper";

import { labelDepthByPosition } from "./label-depth-by-position";

const file = "public/archive/label-depth-by-position/evidence/example-positions/example-positions.txt";
const examples = readFileSync(file, "utf8").split(/\n(?=Example \d+ of 48)/).slice(1);

const line = (example: string, name: string) =>
  example.split("\n").find((candidate) => candidate.startsWith(`${name}: `))?.slice(name.length + 2) ?? "";

const figures = (score: PaperText) => score.flatMap((part) => (typeof part === "object" && "figure" in part ? [part.figure] : []));

const boards = allSections(labelDepthByPosition)
  .flatMap((section) => section.blocks)
  .flatMap((block) => (block.kind === "boards" ? block.boards : []))
  .filter((board) => board.scores !== undefined);

function recordedScore(board: ExampleBoard, search: string): string {
  const example = examples.find((candidate) => line(candidate, "FEN") === board.fen);
  if (example !== undefined) return line(example, `${search}-node score`);
  const before = examples.find((candidate) => line(candidate, "Next FEN") === board.fen) ?? "";
  return line(before, `Next position's stored ${search}-node score`);
}

describe("the boards from Stone's own games", () => {
  test("are the first four of each group, and the pair one ply apart", () => {
    const firstFour = [0, 1, 2, 3, 24, 25, 26, 27].map((index) => line(examples[index] ?? "", "FEN"));
    const pair = [line(examples[0] ?? "", "FEN"), line(examples[0] ?? "", "Next FEN")];
    expect(boards.map((board) => board.fen)).toEqual([...pair, ...firstFour]);
  });

  test.each(boards.map((board) => [`${board.name}: ${board.fen}`, board] as const))("show the recorded White scores of %s", (_, board) => {
    for (const row of board.scores ?? []) {
      const recorded = recordedScore(board, /\d+,000/.exec(row.search)?.[0] ?? "");
      const [centipawns, winChance] = figures(row.score);
      expect(recorded.replace("White (to move)", "White")).toContain(`White ${centipawns}, White's win chance ${winChance}`);
    }
  });
});
