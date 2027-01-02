import type { Chess } from "chessops/chess";
import { makeSan } from "chessops/san";
import type { NormalMove } from "chessops/types";

export type LineMove = { readonly number: string; readonly san: string };

export function lineMoves(start: Chess, moves: readonly NormalMove[]): readonly LineMove[] {
  const position = start.clone();
  return moves.map((move, index) => {
    const { turn, fullmoves } = position;
    const san = makeSan(position, move);
    position.play(move);
    if (turn === "white") {
      return { number: `${fullmoves}.`, san };
    }
    return { number: index === 0 ? `${fullmoves}...` : "", san };
  });
}

export function lineText(moves: readonly LineMove[]): string {
  return moves.map(({ number, san }) => (number === "" ? san : `${number} ${san}`)).join(" ");
}
