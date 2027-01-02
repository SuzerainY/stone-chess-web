import type { Chess } from "chessops/chess";

export type FiftyMoveClock = { readonly halfmoves: number; readonly prominent: boolean };

const shownFrom = 60;
const prominentFrom = 80;
const tablebasePieces = 7;

export function fiftyMoveClock({ halfmoves }: Chess): FiftyMoveClock | undefined {
  return halfmoves < shownFrom ? undefined : { halfmoves, prominent: halfmoves >= prominentFrom };
}

export function needsTablebaseNote({ board }: Chess): boolean {
  return board.occupied.size() <= tablebasePieces;
}
