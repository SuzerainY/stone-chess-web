import type { Chess } from "chessops/chess";

import type { SearchLine } from "@/engine/uci";
import { sideView, type Score } from "@/engine/score";
import { replay } from "@/game/rules";

type Mate = { readonly plies: number; readonly provenDepth: number };

const extraDepthToMate = 7;
const extraDepthToBeMated = 8;

function mateOf(position: Chess, score: Score): Mate | undefined {
  const view = sideView(score, position.turn);
  if (view.kind === "cp") {
    return undefined;
  }
  const twice = 2 * Math.abs(view.moves);
  return view.moves > 0
    ? { plies: twice - 1, provenDepth: twice + extraDepthToMate }
    : { plies: twice, provenDepth: twice + extraDepthToBeMated };
}

export function showsWholeMate(position: Chess, { score, moves }: Pick<SearchLine, "score" | "moves">): boolean {
  return mateOf(position, score)?.plies === moves.length && replay(position, moves).current.isCheckmate();
}

export function isProvenMate(position: Chess, line: Pick<SearchLine, "depth" | "score" | "moves">): boolean {
  const mate = mateOf(position, line.score);
  return mate !== undefined && line.depth >= mate.provenDepth && showsWholeMate(position, line);
}
