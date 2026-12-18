import type { NormalMove } from "chessops/types";

import type { Line } from "@/game/rules";

import { replyPacing } from "./levels";

export type ReplyFacts = {
  readonly legalMoves: number;
  readonly recapture: boolean;
  readonly scoreGapCp: number | undefined;
};

export type ReplyTiming = {
  readonly searchMs: number;
  readonly stoneRemainingMs: number | undefined;
  readonly topUpOnly: boolean;
};

function unit(value: number, low: number, high: number): number {
  return Math.min(1, Math.max(0, (value - low) / (high - low)));
}

function isObvious(facts: ReplyFacts): boolean {
  const standsOut = facts.scoreGapCp !== undefined && facts.scoreGapCp >= replyPacing.clearGapCp;
  return facts.legalMoves === 1 || facts.recapture || standsOut;
}

function complexity(facts: ReplyFacts): number {
  const breadth = unit(facts.legalMoves, replyPacing.fewMoves, replyPacing.manyMoves);
  if (facts.scoreGapCp === undefined) {
    return breadth;
  }
  const closeness = 1 - unit(facts.scoreGapCp, replyPacing.closeGapCp, replyPacing.clearGapCp);
  return (breadth + closeness) / 2;
}

function targetMs(facts: ReplyFacts, timing: ReplyTiming, random: number): number {
  if (isObvious(facts)) {
    return replyPacing.quickMs;
  }
  if (timing.topUpOnly) {
    return replyPacing.minMs;
  }
  const share = replyPacing.complexityShare * complexity(facts) + (1 - replyPacing.complexityShare) * random;
  return replyPacing.minMs + (replyPacing.maxMs - replyPacing.minMs) * share;
}

export function replyDelayMs(facts: ReplyFacts, timing: ReplyTiming, random: number): number {
  const cap =
    timing.stoneRemainingMs === undefined ? Infinity : Math.max(0, timing.stoneRemainingMs) / replyPacing.clockFraction;
  return Math.max(0, Math.min(targetMs(facts, timing, random), cap) - timing.searchMs);
}

export function isRecapture(line: Line, lastMove: NormalMove | undefined, reply: NormalMove): boolean {
  const before = line.positions[line.positions.length - 2];
  return (
    lastMove !== undefined && before !== undefined && reply.to === lastMove.to && before.board.occupied.has(lastMove.to)
  );
}
