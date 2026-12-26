import type { Color, NormalMove } from "chessops/types";
import { opposite } from "chessops/util";

import type { SearchOutcome } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";
import { legalMoves } from "@/game/moves";
import { extend, type Line } from "@/game/rules";

import { conversionGo, inConversion } from "./conversion";
import {
  drawHorizon,
  endedCp,
  glanceCp,
  horizonGo,
  materialCp,
  pickAmongTop,
  searchedCp,
  type HorizonStrength,
  type NonEmpty,
  type ScoredMove,
} from "./horizon";
import type { StoneChoice, StoneSearch } from "./stone-move";

export type HorizonGame = {
  readonly startFen: string;
  readonly moves: readonly NormalMove[];
  readonly line: Line;
};

type Stopped = { readonly kind: "cancelled" | "failed" };

type MoveScore = { readonly kind: "scored"; readonly cp: number } | Stopped;

type ScoredMoves = { readonly kind: "scored"; readonly moves: NonEmpty<ScoredMove> } | Stopped;

type Scoring = {
  readonly game: HorizonGame;
  readonly horizon: number;
  readonly search: StoneSearch;
};

export const glanceHorizon = 0;

export function searchDepth(horizon: number): number {
  return Math.max(1, horizon);
}

function seenCp(scoring: Scoring, after: Line, mover: Color, searched: number): number {
  return scoring.horizon === glanceHorizon ? glanceCp(materialCp(after.current, mover), searched) : searched;
}

function outcomeScore(outcome: SearchOutcome, scoring: Scoring, after: Line, mover: Color): MoveScore {
  switch (outcome.kind) {
    case "move":
      return outcome.score === undefined
        ? { kind: "failed" }
        : { kind: "scored", cp: seenCp(scoring, after, mover, searchedCp(outcome.score, mover)) };
    case "cancelled":
    case "failed":
      return { kind: outcome.kind };
  }
}

async function scoreMove(scoring: Scoring, move: NormalMove): Promise<MoveScore> {
  const { game, horizon, search } = scoring;
  const mover = game.line.current.turn;
  const after = extend(game.line, move);
  const ended = endedCp(after, mover);
  if (ended !== undefined) {
    return { kind: "scored", cp: ended };
  }
  const outcome = await search({
    position: positionCommand(game.startFen, [...game.moves, move]),
    go: horizonGo(searchDepth(horizon)),
    rootTurn: opposite(mover),
  });
  return outcomeScore(outcome, scoring, after, mover);
}

async function scoreInTurn(scoring: Scoring, [first, ...rest]: NonEmpty<NormalMove>): Promise<ScoredMoves> {
  const head = await scoreMove(scoring, first);
  if (head.kind !== "scored") {
    return head;
  }
  const scored: [ScoredMove, ...ScoredMove[]] = [{ move: first, cp: head.cp }];
  for (const move of rest) {
    const score = await scoreMove(scoring, move);
    if (score.kind !== "scored") {
      return score;
    }
    scored.push({ move, cp: score.cp });
  }
  return { kind: "scored", moves: scored };
}

async function convert(game: HorizonGame, search: StoneSearch): Promise<StoneChoice> {
  const outcome = await search({
    position: positionCommand(game.startFen, game.moves),
    go: conversionGo,
    rootTurn: game.line.current.turn,
  });
  return outcome.kind === "move" ? { kind: "move", move: outcome.move } : { kind: outcome.kind };
}

export async function pickByHorizon(
  game: HorizonGame,
  strength: HorizonStrength,
  search: StoneSearch,
  random: () => number,
): Promise<StoneChoice> {
  const [first, ...rest] = legalMoves(game.line.current);
  if (first === undefined) {
    return { kind: "failed" };
  }
  if (rest.length === 0) {
    return { kind: "move", move: first };
  }
  if (inConversion(game.line, game.line.current.turn)) {
    return convert(game, search);
  }
  const scoring: Scoring = { game, horizon: drawHorizon(strength.shares, random()), search };
  const scored = await scoreInTurn(scoring, [first, ...rest]);
  return scored.kind === "scored"
    ? { kind: "move", move: pickAmongTop(scored.moves, strength.topMoves, strength.temperatureCp, random()) }
    : scored;
}
