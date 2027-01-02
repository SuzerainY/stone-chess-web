import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";
import { legalUciMoves } from "@/game/moves";

import { isProvenMate, showsWholeMate } from "./mate";

function line(fen: string, moves: number, pv: string) {
  const position = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  const score: Score = { kind: "mate", moves };
  return { position, score, moves: legalUciMoves(position, pv.split(" ")) ?? [] };
}

const whiteMates = line("7k/8/5K2/8/8/8/8/6Q1 w - - 0 1", 2, "f6f7 h8h7 g1h1");
const blackMates = line("6q1/8/8/8/8/5k2/8/7K b - - 0 1", -2, "f3f2 h1h2 g8h8");
const whiteIsMated = line("6q1/8/8/8/8/8/5k2/7K w - - 0 1", -1, "h1h2 g8h8");
const blackIsMated = line("7k/5K2/8/8/8/8/8/6Q1 b - - 0 1", 1, "h8h7 g1h1");

describe("a proven mate", () => {
  test.each([
    ["White mates", whiteMates, 11],
    ["Black mates", blackMates, 11],
    ["White is mated", whiteIsMated, 10],
    ["Black is mated", blackIsMated, 10],
  ])("needs its whole line and enough depth: %s", (_, { position, ...mate }, proven) => {
    expect(isProvenMate(position, { ...mate, depth: proven - 1 })).toBe(false);
    expect(isProvenMate(position, { ...mate, depth: proven })).toBe(true);
    expect(isProvenMate(position, { ...mate, depth: 60, moves: mate.moves.slice(0, -1) })).toBe(false);
  });

  test("is not a line of the right length that doesn't mate, a mate of another length, or a large score", () => {
    const { position, score, moves } = whiteMates;
    const wandering = legalUciMoves(position, ["f6f7", "h8h7", "g1g2"]) ?? [];
    expect(wandering).toHaveLength(3);
    expect(showsWholeMate(position, { score, moves })).toBe(true);
    expect(showsWholeMate(position, { score, moves: wandering })).toBe(false);
    expect(showsWholeMate(position, { score: { kind: "mate", moves: 1 }, moves })).toBe(false);
    expect(showsWholeMate(position, { score: { kind: "cp", cp: 9_000 }, moves })).toBe(false);
  });
});
