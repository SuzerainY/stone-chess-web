import type { Color } from "chessops/types";

export type MoveRow = {
  readonly number: number;
  readonly white: string | undefined;
  readonly black: string | undefined;
};

export function moveRows(firstMove: number, firstTurn: Color, sans: readonly string[]): readonly MoveRow[] {
  const plies: readonly (string | undefined)[] = firstTurn === "white" ? sans : [undefined, ...sans];
  return Array.from({ length: Math.ceil(plies.length / 2) }, (_, row) => ({
    number: firstMove + row,
    white: plies[2 * row],
    black: plies[2 * row + 1],
  }));
}
