import type { NormalMove } from "chessops/types";

import { legalMoveCount } from "@/game/moves";
import { extend, type Line } from "@/game/rules";

import { endingLimits, inConversion, materialPhase } from "./conversion";
import { fullStrengthFloors, replyPacing, replyWaits, type ReplyKind, type Strength } from "./levels";

export type ReplyFacts = {
  readonly moveNumber: number;
  readonly phase: number;
  readonly legalMoves: number;
  readonly recapture: boolean;
  readonly mates: boolean;
  readonly converting: boolean;
  readonly fromTable: boolean;
};

export type StoneClock = { readonly remainingMs: number; readonly incrementMs: number };

export type ReplyTiming = { readonly searchMs: number; readonly clock: StoneClock | undefined };

const kindRules: readonly (readonly [ReplyKind, (facts: ReplyFacts) => boolean])[] = [
  ["mating", (facts) => facts.mates],
  ["obvious", (facts) => facts.legalMoves === 1 || facts.recapture],
  ["converting", (facts) => facts.converting],
  ["opening", (facts) => facts.moveNumber <= replyPacing.openingMoves],
  ["ending", (facts) => facts.phase <= endingLimits.phase],
];

export function replyKind(facts: ReplyFacts): ReplyKind {
  return kindRules.find(([, applies]) => applies(facts))?.[0] ?? "middlegame";
}

export function isRecapture(line: Line, lastMove: NormalMove | undefined, reply: NormalMove): boolean {
  const before = line.positions[line.positions.length - 2];
  return (
    lastMove !== undefined && before !== undefined && reply.to === lastMove.to && before.board.occupied.has(lastMove.to)
  );
}

export function replyFacts(
  strength: Strength,
  line: Line,
  lastMove: NormalMove | undefined,
  reply: NormalMove,
  fromTable: boolean,
): ReplyFacts {
  const stone = line.current.turn;
  return {
    moveNumber: line.current.fullmoves,
    phase: materialPhase(line.current),
    legalMoves: legalMoveCount(line.current),
    recapture: isRecapture(line, lastMove, reply),
    mates: extend(line, reply).current.isCheckmate(),
    converting: strength.kind === "horizon" && inConversion(line, stone),
    fromTable,
  };
}

function capMs(clock: StoneClock | undefined): number {
  return clock === undefined
    ? Infinity
    : Math.max(0, clock.remainingMs) / replyPacing.clockFraction + replyPacing.incrementShare * clock.incrementMs;
}

function waitMs(facts: ReplyFacts, random: number): number {
  const band = replyWaits[replyKind(facts)];
  return band.minMs + (band.maxMs - band.minMs) * random;
}

function floorMs(facts: ReplyFacts): number {
  return facts.fromTable ? fullStrengthFloors.tableMs : fullStrengthFloors.searchedMs;
}

const targetMs: Readonly<Record<Strength["kind"], (facts: ReplyFacts, random: number) => number>> = {
  horizon: waitMs,
  nodeLimit: waitMs,
  full: floorMs,
};

export function replyDelayMs(strength: Strength, facts: ReplyFacts, timing: ReplyTiming, random: number): number {
  const target = Math.min(targetMs[strength.kind](facts, random), capMs(timing.clock));
  return Math.max(0, target - timing.searchMs);
}
