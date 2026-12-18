import type { Chess } from "chessops/chess";
import type { Color, NormalMove } from "chessops/types";

import type { SearchOutcome } from "@/engine/engine";
import { legalMoves } from "@/game/moves";
import { extend, type Line } from "@/game/rules";

import { pickWithin, searchedCp, type ScoredMove } from "./horizon";
import type { PlainStrength } from "./levels";

export const varietyPlies = 8;
export const varietyWindowCp = 20;
export const varietyTemperatureCp = 20;
export const fullVarietyDepth = 6;
export const fullVarietyNodeCap = 10_000;

export type RootMove = { readonly move: NormalMove; readonly after: Line };

export type RootScoring =
  | { readonly kind: "scored"; readonly cp: number }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

export function gamePly(position: Chess): number {
  return 2 * (position.fullmoves - 1) + (position.turn === "white" ? 0 : 1);
}

export function inOpening(position: Chess): boolean {
  return gamePly(position) < varietyPlies;
}

export function varietyGo(strength: PlainStrength): string {
  switch (strength.kind) {
    case "nodeLimit":
      return `go nodes ${strength.nodes}`;
    case "full":
      return `go depth ${fullVarietyDepth} nodes ${fullVarietyNodeCap}`;
  }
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

export function pickOpeningMove(scored: readonly ScoredMove[], random: number): NormalMove | undefined {
  const [first, ...rest] = scored;
  return first === undefined ? undefined : pickWithin([first, ...rest], varietyWindowCp, varietyTemperatureCp, random);
}
