import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { Chess } from "chessops/chess";
import { INITIAL_FEN, makeFen } from "chessops/fen";
import type { NormalMove } from "chessops/types";

import { positionCommand } from "@/engine/uci";
import { legalUciMoves } from "@/game/moves";
import { replay, repetitionKey, ruleEnd, type Line } from "@/game/rules";
import { parseStartPosition } from "@/game/start";
import { isKeyOf } from "@/lichess/json";

export type Phase = "opening" | "middlegame" | "ending";

export const phases: readonly Phase[] = ["opening", "middlegame", "ending"];

export type SetPosition = {
  readonly line: number;
  readonly phase: Phase;
  readonly start: string;
  readonly fen: string;
  readonly moves: readonly NormalMove[];
  readonly position: Chess;
};

export type SetProblem = "phase" | "start" | "fen" | "move" | "gameOver" | "duplicate";

export type ParsedSet =
  | { readonly kind: "ok"; readonly positions: readonly SetPosition[] }
  | { readonly kind: "error"; readonly line: number; readonly problem: SetProblem };

export type SetGame = {
  readonly start: string;
  readonly fen: string;
  readonly moves: readonly NormalMove[];
  readonly line: Line;
};

export type ParsedGame =
  | { readonly kind: "ok"; readonly game: SetGame }
  | { readonly kind: "error"; readonly problem: SetProblem };

type ParsedLine =
  | { readonly kind: "ok"; readonly position: SetPosition }
  | { readonly kind: "error"; readonly problem: SetProblem };

type Start = { readonly fen: string; readonly moveTokens: readonly string[] } | undefined;

const phaseNames: Readonly<Record<Phase, true>> = { opening: true, middlegame: true, ending: true };

const fenFields = 6;

export function isPhase(value: string | undefined): value is Phase {
  return isKeyOf(phaseNames, value);
}

export const noteMark = "#";

function movesAfter(tokens: readonly string[]): readonly string[] | undefined {
  if (tokens.length === 0) {
    return [];
  }
  return tokens[0] === "moves" ? tokens.slice(1) : undefined;
}

const starts: Readonly<Record<"startpos" | "fen", (rest: readonly string[]) => Start>> = {
  startpos: (rest) => {
    const moveTokens = movesAfter(rest);
    return moveTokens === undefined ? undefined : { fen: INITIAL_FEN, moveTokens };
  },
  fen: (rest) => {
    const moveTokens = movesAfter(rest.slice(fenFields));
    return rest.length < fenFields || moveTokens === undefined
      ? undefined
      : { fen: rest.slice(0, fenFields).join(" "), moveTokens };
  },
};

function startOf(tokens: readonly string[]): Start {
  const [kind, ...rest] = tokens;
  return isKeyOf(starts, kind) ? starts[kind](rest) : undefined;
}

function failed(problem: SetProblem): ParsedLine {
  return { kind: "error", problem };
}

function gameFailed(problem: SetProblem): ParsedGame {
  return { kind: "error", problem };
}

export function gameAfter(start: Chess, moves: readonly NormalMove[]): SetGame {
  const fen = makeFen(start.toSetup());
  const startText = positionCommand(fen, moves).replace(/^position /, "");
  return { start: startText, fen, moves, line: replay(start, moves) };
}

function gameFrom(start: NonNullable<Start>): ParsedGame {
  const parsed = parseStartPosition(start.fen);
  if (parsed.kind === "error") {
    return gameFailed("fen");
  }
  const moves = legalUciMoves(parsed.position, start.moveTokens);
  if (moves === undefined) {
    return gameFailed("move");
  }
  const game = gameAfter(parsed.position, moves);
  return ruleEnd(game.line) === undefined ? { kind: "ok", game } : gameFailed("gameOver");
}

export function parseGameTokens(tokens: readonly string[]): ParsedGame {
  const start = startOf(tokens);
  return start === undefined ? gameFailed("start") : gameFrom(start);
}

export function parsePositionLine(line: number, source: string): ParsedLine {
  const [phase, ...rest] = source.trim().split(/\s+/);
  if (!isPhase(phase)) {
    return failed("phase");
  }
  const parsed = parseGameTokens(rest);
  if (parsed.kind === "error") {
    return parsed;
  }
  const { start, fen, moves, line: played } = parsed.game;
  return { kind: "ok", position: { line, phase, start, fen, moves, position: played.current } };
}

export function setLines(text: string): readonly string[] {
  const all = text.split(/\r?\n/);
  return all.at(-1) === "" ? all.slice(0, -1) : all;
}

export function parsePositionSet(text: string): ParsedSet {
  const positions: SetPosition[] = [];
  const seen = new Set<string>();
  for (const [index, source] of setLines(text).entries()) {
    const line = index + 1;
    if (source.startsWith(noteMark)) {
      continue;
    }
    const parsed = parsePositionLine(line, source);
    if (parsed.kind === "error") {
      return { kind: "error", line, problem: parsed.problem };
    }
    const key = repetitionKey(parsed.position.position);
    if (seen.has(key)) {
      return { kind: "error", line, problem: "duplicate" };
    }
    seen.add(key);
    positions.push(parsed.position);
  }
  return { kind: "ok", positions };
}

export const positionSetFile = fileURLToPath(new URL("./data/positions.txt", import.meta.url));

export async function readPositionSet(): Promise<readonly SetPosition[]> {
  const parsed = parsePositionSet(await readFile(positionSetFile, "utf8"));
  if (parsed.kind === "error") {
    throw new Error(`${positionSetFile} line ${parsed.line}: ${parsed.problem}`);
  }
  return parsed.positions;
}

export function searchPosition(position: SetPosition): string {
  return `position ${position.start}`;
}

export function setLine(position: SetPosition): string {
  return `${position.phase} ${position.start}`;
}
