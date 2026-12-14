import { describe, expect, test } from "vitest";

import { materialLead } from "./material";

const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function mirrored(fen: string): string {
  const [placement = "", turn = "w", ...rest] = fen.split(" ");
  const swapCase = (symbol: string) => (symbol === symbol.toUpperCase() ? symbol.toLowerCase() : symbol.toUpperCase());
  const flipped = placement.split("/").reverse().join("/");
  return [[...flipped].map(swapCase).join(""), turn === "w" ? "b" : "w", ...rest].join(" ");
}

describe("materialLead", () => {
  test.each([
    ["the starting position", start],
    ["an even trade of a bishop for a knight", "r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RN1QKBNR w KQkq - 0 1"],
    ["bare kings", "8/8/8/8/8/8/8/k6K w - - 0 1"],
  ])("shows no lead in %s", (_, fen) => {
    expect(materialLead(fen)).toBeUndefined();
  });

  test.each([
    ["a pawn up", "rnbqkbnr/ppp1pppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "white", 1],
    ["the exchange up", "rnbqkbn1/pppppppp/8/8/8/8/PPPPPPPP/RN1QKBNR w KQkq - 0 1", "white", 2],
    ["a queen up", "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "white", 9],
    ["a recorded mate with two queens against a pawn", "8/8/2q5/2q5/p2K4/1r3k2/8/8 w - - 2 79", "black", 24],
  ] as const)("finds %s", (_, fen, color, points) => {
    expect(materialLead(fen)).toEqual({ color, points });
  });

  test("counts a promoted piece at its new value", () => {
    expect(materialLead("4k3/8/8/8/8/8/8/Q3K3 w - - 0 60")).toEqual({ color: "white", points: 9 });
    expect(materialLead("4k3/8/8/8/8/8/8/N3K3 w - - 0 60")).toEqual({ color: "white", points: 3 });
  });

  test.each([
    "rnbqkbnr/ppp1pppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "8/8/2q5/2q5/p2K4/1r3k2/8/8 w - - 2 79",
    "r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RN1QKBNR w KQkq - 0 1",
  ])("gives the other side the same lead when the colours are swapped: %s", (fen) => {
    const lead = materialLead(fen);
    const swapped = materialLead(mirrored(fen));
    expect(swapped?.points).toBe(lead?.points);
    expect(swapped?.color).toBe(lead === undefined ? undefined : lead.color === "white" ? "black" : "white");
  });
});
