import { decodeExportEnd, decodeHead, hasResult, isGameId, type Color } from "./game";
import { isKeyOf, isObject, numberArrayField, numberField, objectField, stringField, type JsonObject } from "./json";
import { decodeOpening, type Opening } from "./opening";
import { decodePosition, type Position } from "./position";
import type { FinishedGame } from "./shown-game";
import { online, type BotStatus, type PlayingStatus } from "./status";

export type CurrentGame =
  | { readonly kind: "ongoing"; readonly status: PlayingStatus; readonly opening: Opening | undefined }
  | { readonly kind: "finished"; readonly game: FinishedGame }
  | { readonly kind: "skipped" };

const skipped: CurrentGame = { kind: "skipped" };

const ongoingStatuses: Readonly<Record<"created" | "started", true>> = { created: true, started: true };

const fractionalMinutes: Readonly<Record<number, string>> = { 15: "¼", 30: "½", 45: "¾" };

const centisecondsPerSecond = 100;

const clockIndexParity: Readonly<Record<Color, number>> = { white: 0, black: 1 };

function timeControlOf(clock: JsonObject | undefined): string | undefined {
  const initial = clock === undefined ? undefined : numberField(clock, "initial");
  const increment = clock === undefined ? undefined : numberField(clock, "increment");
  if (initial === undefined || increment === undefined) {
    return undefined;
  }
  return `${fractionalMinutes[initial] ?? String(initial / 60)}+${increment}`;
}

function finalClock(centiseconds: readonly number[], color: Color, initialSeconds: number): number {
  const last = centiseconds.length - 1;
  const index = last % 2 === clockIndexParity[color] ? last : last - 1;
  return (centiseconds[index] ?? initialSeconds * centisecondsPerSecond) / centisecondsPerSecond;
}

function finalClockFields(game: JsonObject): JsonObject {
  const clock = objectField(game, "clock");
  const initial = clock === undefined ? undefined : numberField(clock, "initial");
  const centiseconds = numberArrayField(game, "clocks");
  if (initial === undefined || centiseconds === undefined) {
    return {};
  }
  return { wc: finalClock(centiseconds, "white", initial), bc: finalClock(centiseconds, "black", initial) };
}

function plyCount(moves: string): number {
  return moves.split(" ").filter((move) => move !== "").length;
}

function finalPosition(game: JsonObject): Position | undefined {
  const fields = stringField(game, "lastFen")?.split(" ");
  const moves = stringField(game, "moves");
  if (fields === undefined || fields.length !== 6 || moves === undefined) {
    return undefined;
  }
  const fullMoves = Math.floor(plyCount(moves) / 2) + 1;
  const fen = [...fields.slice(0, 5), String(fullMoves)].join(" ");
  return decodePosition({ fen, lm: stringField(game, "lastMove"), ...finalClockFields(game) });
}

function finishedGameOf(game: JsonObject, botId: string): FinishedGame | undefined {
  const head = decodeHead(game, botId);
  const end = decodeExportEnd(game);
  const position = finalPosition(game);
  if (head === undefined || end === undefined || position === undefined || !hasResult(end.status)) {
    return undefined;
  }
  return {
    head,
    timeControl: timeControlOf(objectField(game, "clock")),
    position,
    opening: decodeOpening(game),
    status: end.status,
    winner: end.winner,
  };
}

export function finishedStandardGame(game: JsonObject, botId: string): FinishedGame | undefined {
  return stringField(game, "variant") === "standard" ? finishedGameOf(game, botId) : undefined;
}

function endedGame(game: JsonObject, botId: string): CurrentGame {
  const finished = finishedStandardGame(game, botId);
  return finished === undefined ? skipped : { kind: "finished", game: finished };
}

export function decodeCurrentGame(json: unknown, botId: string): CurrentGame | undefined {
  const game = isObject(json) ? json : undefined;
  const id = game === undefined ? undefined : stringField(game, "id");
  const status = game === undefined ? undefined : stringField(game, "status");
  if (game === undefined || !isGameId(id) || status === undefined) {
    return undefined;
  }
  if (!isKeyOf(ongoingStatuses, status)) {
    return endedGame(game, botId);
  }
  return {
    kind: "ongoing",
    status: {
      kind: "playing",
      gameId: id,
      timeControl: timeControlOf(objectField(game, "clock")),
      standard: stringField(game, "variant") === "standard",
    },
    opening: decodeOpening(game),
  };
}

export function statusOfCurrentGame(game: CurrentGame): BotStatus {
  return game.kind === "ongoing" ? game.status : online;
}
