import type { Chess } from "chessops/chess";
import { ROLES, type ByRole, type Color, type NormalMove } from "chessops/types";
import { opposite } from "chessops/util";

import { sideView, type Score } from "@/engine/score";
import { ruleEnd, type Line } from "@/game/rules";

export type NonEmpty<T> = readonly [T, ...T[]];

export type HorizonShare = { readonly horizon: number; readonly share: number };

export type HorizonStrength = {
  readonly kind: "horizon";
  readonly shares: NonEmpty<HorizonShare>;
  readonly topMoves: number;
  readonly temperatureCp: number;
};

export type ScoredMove = { readonly move: NormalMove; readonly cp: number };

type Weighted<T> = { readonly item: T; readonly weight: number };

export const mateCp = 2000;

export const scoreClampCp = 1500;

export const glanceShareOfH1 = 0.1;

const pieceCp: Readonly<ByRole<number>> = { pawn: 100, knight: 300, bishop: 300, rook: 500, queen: 900, king: 0 };

function mapNonEmpty<T, U>(items: NonEmpty<T>, map: (item: T) => U): NonEmpty<U> {
  const [first, ...rest] = items;
  return [map(first), ...rest.map(map)];
}

export function drawWeighted<T>(items: NonEmpty<Weighted<T>>, random: number): T {
  const target = random * items.reduce((sum, entry) => sum + entry.weight, 0);
  let bound = 0;
  let drawn = items[0].item;
  for (const { item, weight } of items.filter((entry) => entry.weight > 0)) {
    drawn = item;
    bound += weight;
    if (target < bound) {
      break;
    }
  }
  return drawn;
}

export function drawHorizon(shares: NonEmpty<HorizonShare>, random: number): number {
  return drawWeighted(
    mapNonEmpty(shares, (share) => ({ item: share.horizon, weight: share.share })),
    random,
  );
}

function softmaxDraw(
  scored: NonEmpty<ScoredMove>,
  eligible: (candidate: ScoredMove, best: number) => boolean,
  temperatureCp: number,
  random: number,
): NormalMove {
  const best = Math.max(...scored.map((candidate) => candidate.cp));
  const weight = (candidate: ScoredMove) =>
    eligible(candidate, best) ? Math.exp((candidate.cp - best) / temperatureCp) : 0;
  return drawWeighted(
    mapNonEmpty(scored, (candidate) => ({ item: candidate.move, weight: weight(candidate) })),
    random,
  );
}

export function pickAmongTop(
  scored: NonEmpty<ScoredMove>,
  topMoves: number,
  temperatureCp: number,
  random: number,
): NormalMove {
  const better = (candidate: ScoredMove) => scored.filter((other) => other.cp > candidate.cp).length;
  return softmaxDraw(scored, (candidate) => better(candidate) < topMoves, temperatureCp, random);
}

function isWithin(candidate: ScoredMove, best: number, windowCp: number): boolean {
  return candidate.cp >= best - windowCp;
}

export function withinWindow(scored: readonly ScoredMove[], windowCp: number): ScoredMove[] {
  const best = Math.max(...scored.map((candidate) => candidate.cp));
  return scored.filter((candidate) => isWithin(candidate, best, windowCp));
}

export function pickWithin(
  scored: NonEmpty<ScoredMove>,
  windowCp: number,
  temperatureCp: number,
  random: number,
): NormalMove {
  return softmaxDraw(scored, (candidate, best) => isWithin(candidate, best, windowCp), temperatureCp, random);
}

function clampCp(cp: number): number {
  return Math.min(scoreClampCp, Math.max(-scoreClampCp, cp));
}

export function materialCp(position: Chess, side: Color): number {
  const count = (color: Color) =>
    ROLES.reduce((sum, role) => sum + pieceCp[role] * position.board.pieces(color, role).size(), 0);
  return count(side) - count(opposite(side));
}

export function glanceCp(material: number, h1Cp: number): number {
  return material + h1Cp * glanceShareOfH1;
}

export function endedCp(afterMove: Line, mover: Color): number | undefined {
  const end = ruleEnd(afterMove);
  if (end === undefined) {
    return undefined;
  }
  return end.winner === undefined ? 0 : end.winner === mover ? mateCp : -mateCp;
}

function mateInCp(moves: number): number {
  return Math.sign(moves) * (mateCp - Math.abs(moves));
}

export function searchedCp(whiteScore: Score, mover: Color): number {
  const score = sideView(whiteScore, mover);
  return score.kind === "cp" ? clampCp(score.cp) : mateInCp(score.moves);
}

export function horizonGo(depth: number): string {
  return `go depth ${depth}`;
}
