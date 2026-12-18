import type { Chess } from "chessops/chess";
import type { Color, NormalMove } from "chessops/types";

import type { SearchOutcome } from "@/engine/engine";
import { legalMoves } from "@/game/moves";
import { extend, type Line } from "@/game/rules";

import { pickWithin, searchedCp, type ScoredMove } from "./horizon";
import type { PlainStrength } from "./levels";

export type Variety = {
  readonly plies: number;
  readonly windowCp: number;
  readonly go: string;
};

const varietyTemperatureCp = 20;
const nodeLimitedVarietyPlies = 8;
const nodeLimitedVarietyWindowCp = 20;
const firstMoveVarietyPlies = 2;
const fullVarietyWindowCp = 10;
const fullVarietyDepth = 8;
const fullVarietyNodeCap = 50_000;

export type RootMove = { readonly move: NormalMove; readonly after: Line };

export type RootScoring =
  | { readonly kind: "scored"; readonly cp: number }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

export function gamePly(position: Chess): number {
  return 2 * (position.fullmoves - 1) + (position.turn === "white" ? 0 : 1);
}

export function varietyFor(strength: PlainStrength): Variety {
  switch (strength.kind) {
    case "nodeLimit":
      return { plies: nodeLimitedVarietyPlies, windowCp: nodeLimitedVarietyWindowCp, go: `go nodes ${strength.nodes}` };
    case "full":
      return {
        plies: firstMoveVarietyPlies,
        windowCp: fullVarietyWindowCp,
        go: `go depth ${fullVarietyDepth} nodes ${fullVarietyNodeCap}`,
      };
  }
}

export function inOpening(position: Chess, variety: Variety): boolean {
  return gamePly(position) < variety.plies;
}

export function rootMoves(line: Line): RootMove[] {
  return legalMoves(line.current).map((move) => ({ move, after: extend(line, move) }));
}

export function rootScoring(outcome: SearchOutcome, mover: Color): RootScoring {
  switch (outcome.kind) {
    case "move":
      return outcome.score === undefined ? { kind: "failed" } : { kind: "scored", cp: searchedCp(outcome.score, mover) };
    case "cancelled":
      return outcome;
    case "failed":
      return outcome;
  }
}

export function pickOpeningMove(
  scored: readonly ScoredMove[],
  variety: Variety,
  random: number,
): NormalMove | undefined {
  const [first, ...rest] = scored;
  return first === undefined ? undefined : pickWithin([first, ...rest], variety.windowCp, varietyTemperatureCp, random);
}
