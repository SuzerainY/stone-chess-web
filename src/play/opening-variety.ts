import type { Chess } from "chessops/chess";
import type { Color, NormalMove } from "chessops/types";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";
import { legalMoves } from "@/game/moves";
import { extend, type Line } from "@/game/rules";

import { endedCp, pickWithin, searchedCp, type ScoredMove } from "./horizon";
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

export type RootScores =
  | { readonly kind: "scored"; readonly moves: readonly ScoredMove[] }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

export type RootSearch = (request: SearchRequest) => Promise<SearchOutcome>;

export type ScoredGame = { readonly fen: string; readonly moves: readonly NormalMove[]; readonly line: Line };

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

export async function scoreRootMove(
  search: RootSearch,
  game: ScoredGame,
  root: RootMove,
  variety: Variety,
  isCurrent: () => boolean,
): Promise<RootScoring> {
  const mover = game.line.current.turn;
  const ended = endedCp(root.after, mover);
  if (ended !== undefined) {
    return { kind: "scored", cp: ended };
  }
  if (!isCurrent()) {
    return { kind: "cancelled" };
  }
  const outcome = await search({
    position: positionCommand(game.fen, [...game.moves, root.move]),
    go: variety.go,
    rootTurn: root.after.current.turn,
  });
  return rootScoring(outcome, mover);
}

export async function scoreRootMoves(
  search: RootSearch,
  game: ScoredGame,
  variety: Variety,
  isCurrent: () => boolean,
): Promise<RootScores> {
  const scored: ScoredMove[] = [];
  for (const root of rootMoves(game.line)) {
    const scoring = await scoreRootMove(search, game, root, variety, isCurrent);
    if (scoring.kind !== "scored") {
      return scoring;
    }
    scored.push({ move: root.move, cp: scoring.cp });
  }
  return { kind: "scored", moves: scored };
}

export function pickOpeningMove(
  scored: readonly ScoredMove[],
  variety: Variety,
  random: number,
): NormalMove | undefined {
  const [first, ...rest] = scored;
  return first === undefined ? undefined : pickWithin([first, ...rest], variety.windowCp, varietyTemperatureCp, random);
}
