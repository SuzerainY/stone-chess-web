import type { Color } from "chessops/types";

import { isObject, numberField, objectField, parseJson, type JsonObject } from "@/lichess/json";

import { byLevel, type LevelId } from "./levels";

export type Outcome = "win" | "draw" | "loss";

export type Tally = Readonly<Record<Outcome, number>>;

export type PlayRecord = Readonly<Record<LevelId, Tally>>;

export const recordStorageKey = "stone-chess-play-record";

const outcomes: readonly Outcome[] = ["win", "draw", "loss"];

function count(json: JsonObject | undefined, outcome: Outcome): number {
  const value = json === undefined ? undefined : numberField(json, outcome);
  return value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function decodeTally(json: JsonObject | undefined): Tally {
  return { win: count(json, "win"), draw: count(json, "draw"), loss: count(json, "loss") };
}

export function decodeRecord(text: string | null): PlayRecord {
  const json = parseJson(text ?? "");
  const levels = isObject(json) ? json : undefined;
  return byLevel((level) => decodeTally(levels === undefined ? undefined : objectField(levels, level)));
}

export function encodeRecord(record: PlayRecord): string {
  return JSON.stringify(record);
}

export function withOutcome(record: PlayRecord, level: LevelId, outcome: Outcome): PlayRecord {
  const tally = record[level];
  return { ...record, [level]: { ...tally, [outcome]: tally[outcome] + 1 } };
}

export function outcomeFor(winner: Color | undefined, player: Color): Outcome {
  if (winner === undefined) {
    return "draw";
  }
  return winner === player ? "win" : "loss";
}

export function gamesIn(tally: Tally): number {
  return outcomes.reduce((sum, outcome) => sum + tally[outcome], 0);
}
