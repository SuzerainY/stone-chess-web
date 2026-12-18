import { isNormal, type Color, type NormalMove } from "chessops/types";
import { makeUci, parseUci } from "chessops/util";

import { isKeyOf } from "@/lichess/json";

import { whiteView, type Score } from "./score";

export type EngineLine =
  | { readonly kind: "info"; readonly score: Score }
  | { readonly kind: "bestmove"; readonly move: NormalMove | undefined }
  | { readonly kind: "other" };

type LineParser = (tokens: readonly string[], rootTurn: Color) => EngineLine;

const other: EngineLine = { kind: "other" };
const integerPattern = /^-?\d+$/;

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

function parseInfo(tokens: readonly string[], rootTurn: Color): EngineLine {
  const at = tokens.indexOf("score");
  const score = tokens[1] === "string" || at < 0 ? undefined : scoreOf(tokens[at + 1], tokens[at + 2]);
  return score === undefined ? other : { kind: "info", score: whiteView(score, rootTurn) };
}

function parseBestMove(tokens: readonly string[]): EngineLine {
  const move = tokens[1] === undefined ? undefined : parseUci(tokens[1]);
  return { kind: "bestmove", move: move !== undefined && isNormal(move) ? move : undefined };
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
