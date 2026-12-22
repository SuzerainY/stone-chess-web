import type { Chess } from "chessops/chess";
import { makeFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import type { ByColor, Color, NormalMove } from "chessops/types";
import { opposite } from "chessops/util";

import type { Score } from "@/engine/score";
import { replay, ruleEnd, timeoutEnd, type Line, type RuleEnd, type TimeoutEnd } from "@/game/rules";
import { emptyTree, nodesAlong, playFirst, type MoveTree, type Path } from "@/game/tree";

import {
  flaggedSide,
  handOver,
  pauseClock,
  pressClock,
  readClock,
  resumeClock,
  startClock,
  stopClock,
  type Clock,
} from "./clock";
import { acceptsDraw } from "./draw-offer";
import type { OfferedLevelId } from "./levels";
import { controls, type ControlId } from "./time-control";

export type PlaySettings = {
  readonly stoneColor: Color;
  readonly level: OfferedLevelId;
  readonly control: ControlId;
};

export type GameEnd =
  | RuleEnd
  | TimeoutEnd
  | { readonly reason: "resignation"; readonly winner: Color }
  | { readonly reason: "agreement"; readonly winner: undefined };

export type PlayGame = {
  readonly settings: PlaySettings;
  readonly startedAt: number;
  readonly tree: MoveTree;
  readonly path: Path;
  readonly clock: Clock | undefined;
  readonly drawOfferedAtPly: number | undefined;
  readonly end: GameEnd | undefined;
};

export function newGame(settings: PlaySettings, start: Chess, now: number): PlayGame {
  const control = controls[settings.control];
  return {
    settings,
    startedAt: now,
    tree: emptyTree(start),
    path: [],
    clock: control === undefined ? undefined : startClock(control, now),
    drawOfferedAtPly: undefined,
    end: undefined,
  };
}

export function movesOf(game: PlayGame): NormalMove[] {
  return nodesAlong(game.tree, game.path).map((node) => node.move);
}

export function lineOf(game: PlayGame): Line {
  return replay(game.tree.start, movesOf(game));
}

export function startFen(game: PlayGame): string {
  return makeFen(game.tree.start.toSetup());
}

export function playerColor(game: PlayGame): Color {
  return opposite(game.settings.stoneColor);
}

export function isStoneTurn(game: PlayGame, line: Line): boolean {
  return game.end === undefined && line.current.turn === game.settings.stoneColor;
}

export function isPlayerTurn(game: PlayGame, line: Line): boolean {
  return game.end === undefined && line.current.turn === playerColor(game);
}

function withClock(game: PlayGame, update: (clock: Clock) => Clock): PlayGame {
  return game.clock === undefined ? game : { ...game, clock: update(game.clock) };
}

function ended(game: PlayGame, end: GameEnd, now: number): PlayGame {
  return { ...withClock(game, (clock) => stopClock(clock, now)), end };
}

export function flag(game: PlayGame, now: number): PlayGame {
  const flagged = game.clock === undefined || game.end !== undefined ? undefined : flaggedSide(game.clock, now);
  return flagged === undefined ? game : ended(game, timeoutEnd(lineOf(game).current, flagged), now);
}

function advance(game: PlayGame, move: NormalMove, now: number): PlayGame {
  const line = lineOf(game);
  const mover = line.current.turn;
  const next = line.current.clone();
  next.play(move);
  const { tree, path } = playFirst(game.tree, game.path, move, makeSan(line.current, move));
  const moved = withClock({ ...game, tree, path }, (clock) => pressClock(clock, mover, now, path.length));
  const end = ruleEnd({ positions: [...line.positions, next], current: next });
  return end === undefined ? moved : ended(moved, end, now);
}

export function playPlayerMove(game: PlayGame, move: NormalMove, now: number): PlayGame {
  const current = flag(game, now);
  return current.end === undefined ? advance(current, move, now) : current;
}

export function playStoneMove(game: PlayGame, move: NormalMove, now: number): PlayGame {
  const current = flag(game, now);
  return current.end === undefined ? advance(current, move, now) : current;
}

export function takebackPlies(game: PlayGame, line: Line): number {
  const plies = line.current.turn === game.settings.stoneColor ? 1 : 2;
  return game.end === undefined && game.path.length >= plies ? plies : 0;
}

export function takeBack(game: PlayGame, now: number): PlayGame {
  const plies = takebackPlies(game, lineOf(game));
  if (plies === 0) {
    return game;
  }
  const path = game.path.slice(0, game.path.length - plies);
  return { ...withClock(game, (clock) => handOver(clock, playerColor(game), now, path.length)), path };
}

export function resign(game: PlayGame, now: number): PlayGame {
  return game.end === undefined ? ended(game, { reason: "resignation", winner: game.settings.stoneColor }, now) : game;
}

export function canOfferDraw(game: PlayGame, line: Line): boolean {
  return isPlayerTurn(game, line) && game.drawOfferedAtPly !== game.path.length;
}

export function clockReading(game: PlayGame, now: number): ByColor<number> | undefined {
  return game.clock === undefined ? undefined : readClock(game.clock, now);
}

export function answerDrawOffer(
  game: PlayGame,
  whiteScore: Score | undefined,
  offeredClockMs: ByColor<number> | undefined,
  now: number,
): PlayGame {
  const offer = { position: lineOf(game).current, stoneColor: game.settings.stoneColor, clockMs: offeredClockMs };
  return acceptsDraw(whiteScore, offer)
    ? ended(game, { reason: "agreement", winner: undefined }, now)
    : { ...game, drawOfferedAtPly: game.path.length };
}

export function pause(game: PlayGame, now: number): PlayGame {
  return withClock(game, (clock) => pauseClock(clock, now));
}

export function resume(game: PlayGame, now: number): PlayGame {
  return withClock(game, (clock) => resumeClock(clock, now));
}
