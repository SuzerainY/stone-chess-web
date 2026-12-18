import type { Color } from "chessops/types";

import { sideView, type Score } from "@/engine/score";

export type DrawOfferStatus = "none" | "considering" | "declined";

export const drawAcceptanceCp = -30;

export const drawCheckNodes = 50_000;

export const drawCheckGo = `go nodes ${drawCheckNodes}`;

export function acceptsDraw(stoneScore: Score | undefined, stoneColor: Color): boolean {
  if (stoneScore === undefined) {
    return false;
  }
  const own = sideView(stoneScore, stoneColor);
  return own.kind === "cp" ? own.cp <= drawAcceptanceCp : own.moves < 0;
}
