import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { expect, test } from "vitest";

import { fiftyMoveClock, needsTablebaseNote } from "./position-notes";

const at = (fen: string) => Chess.fromSetup(parseFen(fen).unwrap()).unwrap();

test.each([
  [59, undefined],
  [60, { halfmoves: 60, prominent: false }],
  [79, { halfmoves: 79, prominent: false }],
  [80, { halfmoves: 80, prominent: true }],
  [99, { halfmoves: 99, prominent: true }],
])("the 50-move clock shows from 60, and prominently from 80: %d", (halfmoves, clock) => {
  expect(fiftyMoveClock(at(`7k/8/8/8/8/8/8/R5K1 w - - ${halfmoves} 90`))).toEqual(clock);
});

test("the tablebase note is for seven pieces or fewer, kings and pawns included", () => {
  expect(needsTablebaseNote(at("7k/7P/8/4K3/8/3B4/8/8 w - - 9 113"))).toBe(true);
  expect(needsTablebaseNote(at("7k/pp6/8/8/8/8/PP6/R5K1 w - - 0 1"))).toBe(true);
  expect(needsTablebaseNote(at("7k/ppp5/8/8/8/8/PP6/R5K1 w - - 0 1"))).toBe(false);
});
