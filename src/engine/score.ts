import type { Color } from "chessops/types";

export type Score =
  | { readonly kind: "cp"; readonly cp: number }
  | { readonly kind: "mate"; readonly moves: number };

function negated(value: number): number {
  return 0 - value;
}

const turnedFor: Readonly<Record<Color, (score: Score) => Score>> = {
  white: (score) => score,
  black: (score) =>
    score.kind === "cp" ? { kind: "cp", cp: negated(score.cp) } : { kind: "mate", moves: negated(score.moves) },
};

export function whiteView(sideToMoveScore: Score, sideToMove: Color): Score {
  return turnedFor[sideToMove](sideToMoveScore);
}

export function sideView(whiteScore: Score, side: Color): Score {
  return turnedFor[side](whiteScore);
}
