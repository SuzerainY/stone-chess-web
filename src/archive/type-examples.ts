import type { Color, SquareName } from "chessops/types";
import { parseSquare } from "chessops/util";

import { isObject } from "@/lichess/json";

import type { BoardRole, DrawnGame, TypeBoard, TypeExamples } from "./type-entry";
import type { ProofMove, ProofNumber, ProofPart, ProofSquares } from "./type-proof";

type Check<T> = (value: unknown) => value is T;

type Fields<T> = { readonly [K in keyof T]-?: Check<T[K]> };

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isSquare(value: unknown): value is SquareName {
  return typeof value === "string" && parseSquare(value) !== undefined;
}

const colors: readonly unknown[] = ["white", "black"] satisfies readonly Color[];

function isColor(value: unknown): value is Color {
  return colors.includes(value);
}

const roles: readonly unknown[] = ["member", "second", "near-miss"] satisfies readonly BoardRole[];

function isRole(value: unknown): value is BoardRole {
  return roles.includes(value);
}

function optional<T>(check: Check<T>): Check<T | undefined> {
  return (value): value is T | undefined => value === undefined || check(value);
}

function listOf<T>(check: Check<T>): Check<readonly T[]> {
  return (value): value is readonly T[] => Array.isArray(value) && value.every(check);
}

function pairOf<T>(check: Check<T>): Check<readonly [T, T]> {
  return (value): value is readonly [T, T] => Array.isArray(value) && value.length === 2 && value.every(check);
}

function shaped<T>(fields: Fields<T>): Check<T> {
  const checks: readonly (readonly [string, Check<unknown>])[] = Object.entries(fields);
  return (value): value is T => isObject(value) && checks.every(([key, check]) => check(value[key]));
}

const isProofNumber = shaped<ProofNumber>({
  what: isString,
  value: isNumber,
  min: optional(isNumber),
  max: optional(isNumber),
  scale: optional(isString),
  white: optional(isNumber),
  black: optional(isNumber),
  of: optional(isColor),
});

const isProofSquares = shaped<ProofSquares>({
  role: isString,
  squares: listOf(isSquare),
  piece: optional(isString),
  from: optional(isSquare),
});

const isProofMove = shaped<ProofMove>({ piece: isString, from: isSquare, to: isSquare });

const isProofPart = shaped<ProofPart>({
  side: optional(isColor),
  numbers: optional(listOf(isProofNumber)),
  squares: optional(listOf(isProofSquares)),
  moves: optional(listOf(isProofMove)),
  facts: optional(listOf(isString)),
});

const isDrawnGame = shaped<DrawnGame>({ id: isString, ply: isNumber });

const isTypeBoard = shaped<TypeBoard>({
  type: isString,
  role: isRole,
  branch: optional(isString),
  fails: optional(isString),
  fen: isString,
  lastMove: optional(pairOf(isSquare)),
  game: isDrawnGame,
  seed: isString,
  drawIndex: isNumber,
  types: listOf(isString),
  proof: optional(listOf(isProofPart)),
  candidate: optional(listOf(isProofPart)),
});

const isTypeExamples = shaped<TypeExamples>({
  list: isString,
  fingerprint: isString,
  corpusSha256: isString,
  gamesSha256: isString,
  seedPatterns: listOf(isString),
  drawCommit: isString,
  boards: listOf(isTypeBoard),
});

export function parseTypeExamples(value: unknown): TypeExamples | undefined {
  return isTypeExamples(value) ? value : undefined;
}
