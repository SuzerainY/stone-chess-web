import type { Color } from "chessops/types";

import type { EndCopy } from "@/content/play";

import type { GameEnd } from "./game";
import { outcomeFor } from "./record";

export function endSentence(end: GameEnd, player: Color, copy: EndCopy): string {
  switch (end.reason) {
    case "checkmate":
      return end.winner === player ? copy.checkmate.win : copy.checkmate.loss;
    case "timeout":
      return copy.timeout[outcomeFor(end.winner, player)];
    case "resignation":
      return copy.resignation;
    case "agreement":
      return copy.agreement;
    case "stalemate":
    case "insufficientMaterial":
    case "fiftyMoves":
    case "threefold":
      return copy.draws[end.reason];
  }
}

export function resultToken(winner: Color | undefined): string {
  if (winner === undefined) {
    return "1/2-1/2";
  }
  return winner === "white" ? "1-0" : "0-1";
}
