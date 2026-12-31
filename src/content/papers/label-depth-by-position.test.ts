import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { cellText } from "@/archive/derivation";
import { allSections, type Block, type ExampleBoard, type PaperText, type TableBlock } from "@/archive/paper";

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

const evidence = "public/archive/label-depth-by-position/evidence";
const depthGain = readFileSync(`${evidence}/depth-gain/report.txt`, "utf8").split("\n");
const trialReport = readFileSync(`${evidence}/trial/report.txt`, "utf8").split("\n");

function rowsAfter(header: string): ReadonlyMap<string, readonly string[]> {
  const start = depthGain.findIndex((candidate) => candidate.startsWith(header)) + 1;
  const end = depthGain.findIndex((candidate, index) => index > start && candidate.trim() === "");
  return new Map(depthGain.slice(start, end).map((row) => row.trim().split(/\s+/)).map(([name = "", ...fields]) => [name, fields]));
}

const confirming = rowsAfter("type                               beyond");
const overAll = rowsAfter("type                            positions       gain");
const meanGain = Number(/mean gain over all positions (\d\.\d+),/.exec(depthGain.join("\n"))?.[1]);
const allPositions = Number(overAll.get("all")?.[0]);
const lastField = (fields: readonly string[] | undefined) => Number(fields?.at(-1));

const field = (fields: readonly string[] | undefined, index: number) => Number(fields?.[index]);
const shown = (cell: string) => Number(/[-−+]?\d+(?:\.\d+)?/.exec(cell)?.[0].replace("−", "-"));
const decimals = (cell: string) => /\.(\d+)/.exec(cell)?.[1]?.length ?? 0;
const rounds = (exact: number, cell: string) => Math.abs(exact - shown(cell)) <= 0.5 * 10 ** -decimals(cell) + 1e-9;

const isTable = (block: Block): block is TableBlock => block.kind === "table";
const table = (id: string) =>
  allSections(labelDepthByPosition)
    .flatMap((section) => section.blocks)
    .filter(isTable)
    .find((block) => block.id === id);
const rows = (id: string) => (table(id)?.rows ?? []).map((row) => row.map(cellText));

function swingShare(size: number): number {
  const start = trialReport.findIndex((candidate) => candidate.startsWith(`pick ${size}%`));
  const row = trialReport.slice(start).find((candidate) => /^\s+win-chance next-ply swing\s+A\s/.test(candidate)) ?? "";
  return Number(/B\s+(\d+\.\d)%/.exec(row)?.[1]);
}

const typeShare = (name: string) => (field(overAll.get(name), 0) / allPositions) * 100;
const typeHeld = (name: string) => typeShare(name) * (field(overAll.get(name), 1) / meanGain);

describe("the figures by position type", () => {
  test("read the reports' totals", () => {
    expect(meanGain).toBe(0.0018714);
    expect(allPositions).toBe(48_985_510);
  });

  test.each(rows("types-table"))("give %s's extra gain and interval as shares of the mean gain", (name, extra = "", interval = "") => {
    const [beyond, , , , low, high] = confirming.get(name) ?? [];
    const [lowCell = "", highCell = ""] = interval.split(" to ");
    expect(rounds((Number(beyond) / meanGain) * 100, extra)).toBe(true);
    expect(rounds((Number(low) / meanGain) * 100, lowCell)).toBe(true);
    expect(rounds((Number(high) / meanGain) * 100, highCell)).toBe(true);
  });

  test("show every type that gains clearly more or clearly less, and no other", () => {
    const decided = [...confirming].filter(([, fields]) => ["more", "less"].includes(fields.at(-1) ?? "")).map(([name]) => name);
    expect(rows("types-table").map(([name]) => name).toSorted()).toEqual(decided.toSorted());
  });

  test.each(rows("types-against-swing").slice(4))("give %s's share of positions, of the gain, and gain for its size", (label, share = "", held = "", size = "") => {
    const name = label.split(",")[0] ?? "";
    expect(rounds(typeShare(name), share)).toBe(true);
    expect(rounds(typeHeld(name), held)).toBe(true);
    expect(rounds(field(overAll.get(name), 1) / meanGain, size)).toBe(true);
  });

  test("give the swing's picks from the trial, and its top fifth from the rounded fifth", () => {
    const [ten, twenty, thirty, fifth] = rows("types-against-swing");
    for (const [row, size] of [[ten, 10], [twenty, 20], [thirty, 30]] as const) {
      expect(shown(row?.[2] ?? "")).toBe(swingShare(size));
      expect(rounds(swingShare(size) / size, row?.[3] ?? "")).toBe(true);
    }
    const fifthShare = Number([...depthGain.find((line) => line.startsWith("fifths of the swing:"))?.matchAll(/\) (\d+\.\d+)%/g) ?? []].at(-1)?.[1]);
    expect(shown(fifth?.[1] ?? "")).toBe(fifthShare);
    expect(rounds(fifthShare * (lastField(overAll.get("all")) / meanGain), fifth?.[2] ?? "")).toBe(true);
    expect(rounds(lastField(overAll.get("all")) / meanGain, fifth?.[3] ?? "")).toBe(true);
  });

  test("bound the chosen types' share of the gain by the sum of their single shares", () => {
    const chosen = readFileSync(`${evidence}/depth-gain/chosen.txt`, "utf8").trim().split("\n").slice(1);
    const sum = chosen.reduce((total, name) => total + typeHeld(name), 0);
    expect(rounds(sum, "39")).toBe(true);
  });
});
