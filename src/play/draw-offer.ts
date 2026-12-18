import type { Color } from "chessops/types";

import { sideView, type Score } from "@/engine/score";

export const drawAcceptanceCp = -30;

export function acceptsDraw(stoneScore: Score | undefined, stoneColor: Color): boolean {
  if (stoneScore === undefined) {
    return false;
  }
  const own = sideView(stoneScore, stoneColor);
  return own.kind === "cp" ? own.cp <= drawAcceptanceCp : own.moves < 0;
}
