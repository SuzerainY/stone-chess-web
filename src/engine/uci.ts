import { isNormal, type Color, type NormalMove } from "chessops/types";
import { makeUci, parseUci } from "chessops/util";

import { isKeyOf } from "@/lichess/json";

import { whiteView, type Score } from "./score";

export const firstRank = 1;

export type SearchLine = {
  readonly depth: number;
  readonly rank: number;
  readonly score: Score;
  readonly nodes: number;
  readonly moves: readonly NormalMove[];
};

export type EngineLine =
  | { readonly kind: "info"; readonly score: Score; readonly line: SearchLine | undefined }
  | { readonly kind: "bestmove"; readonly move: NormalMove | undefined }
  | { readonly kind: "other" };

type LineParser = (tokens: readonly string[], rootTurn: Color) => EngineLine;

const other: EngineLine = { kind: "other" };
const integerPattern = /^-?\d+$/;
const countPattern = /^\d+$/;

const scoreBuilders: Readonly<Record<Score["kind"], (value: number) => Score>> = {
  cp: (cp) => ({ kind: "cp", cp }),
  mate: (moves) => ({ kind: "mate", moves }),
};

function scoreOf(kind: string | undefined, value: string | undefined): Score | undefined {
  if (!isKeyOf(scoreBuilders, kind) || value === undefined || !integerPattern.test(value)) {
    return undefined;
  }
  return scoreBuilders[kind](Number(value));
}

function countOf(tokens: readonly string[], name: string): number | undefined {
  const at = tokens.indexOf(name);
  const value = at < 0 ? undefined : tokens[at + 1];
  return value !== undefined && countPattern.test(value) ? Number(value) : undefined;
}

function rankOf(tokens: readonly string[]): number | undefined {
  return tokens.includes("multipv") ? countOf(tokens, "multipv") : firstRank;
}

function normalMove(text: string | undefined): NormalMove | undefined {
  const move = text === undefined ? undefined : parseUci(text);
  return move !== undefined && isNormal(move) ? move : undefined;
}

function movesOf(tokens: readonly string[]): readonly NormalMove[] {
  const at = tokens.indexOf("pv");
  const moves = at < 0 ? [] : tokens.slice(at + 1).map(normalMove);
  const unread = moves.indexOf(undefined);
  return moves.slice(0, unread < 0 ? moves.length : unread).filter((move) => move !== undefined);
}

function searchLine(tokens: readonly string[], score: Score): SearchLine | undefined {
  const depth = countOf(tokens, "depth");
  const rank = rankOf(tokens);
  const nodes = countOf(tokens, "nodes");
  return depth === undefined || rank === undefined || nodes === undefined
    ? undefined
    : { depth, rank, score, nodes, moves: movesOf(tokens) };
}

function parseInfo(tokens: readonly string[], rootTurn: Color): EngineLine {
  const at = tokens.indexOf("score");
  const sideScore = tokens[1] === "string" || at < 0 ? undefined : scoreOf(tokens[at + 1], tokens[at + 2]);
  if (sideScore === undefined) {
    return other;
  }
  const score = whiteView(sideScore, rootTurn);
  return { kind: "info", score, line: searchLine(tokens, score) };
}

function parseBestMove(tokens: readonly string[]): EngineLine {
  return { kind: "bestmove", move: normalMove(tokens[1]) };
}

const lineParsers: Readonly<Record<"info" | "bestmove", LineParser>> = {
  info: parseInfo,
  bestmove: parseBestMove,
};

export function parseEngineLine(line: string, rootTurn: Color): EngineLine {
  const tokens = line.trim().split(/\s+/);
  const command = tokens[0];
  return isKeyOf(lineParsers, command) ? lineParsers[command](tokens, rootTurn) : other;
}

export function positionCommand(fen: string, moves: readonly NormalMove[]): string {
  return ["position", "fen", fen, "moves", ...moves.map(makeUci)].join(" ");
}
