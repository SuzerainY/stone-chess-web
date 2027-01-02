import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { expect, test } from "vitest";

import { legalUciMoves } from "@/game/moves";

import { lineMoves, lineText } from "./line-text";

function written(fen: string, pv: string): string {
  const position = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  return lineText(lineMoves(position, legalUciMoves(position, pv.split(" ")) ?? []));
}

test.each([
  ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "e2e4 e7e5 g1f3", "1. e4 e5 2. Nf3"],
  ["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 7", "d7d5 e4d5 d8d5", "7... d5 8. exd5 Qxd5"],
  ["r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 30", "e1g1 e8c8", "30. O-O O-O-O"],
])("a line is numbered as in a game: %s", (fen, pv, text) => {
  expect(written(fen, pv)).toBe(text);
});
