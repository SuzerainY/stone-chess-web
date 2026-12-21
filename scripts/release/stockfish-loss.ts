import type { NormalMove } from "chessops/types";
import { makeUci } from "chessops/util";

import type { Score } from "@/engine/score";

import type { SetGame } from "./positions";
import { finalScore, type UciEngine } from "./stone-process";

export type StockfishScores = (game: SetGame, searchmove: string | undefined, nodes: number) => Promise<Score>;

export type Loss = {
  readonly moveScore: Score;
  readonly bestScore: Score;
  readonly loss: number;
  readonly nodes: number;
};

export type JudgedMove = { readonly move: NormalMove; readonly first: Loss; readonly final: Loss };

export const defaultStockfishNodes = 1_000_000;

export const rescoreMarginCp = 10;

export const rescoreFactor = 4;

export const mateValueCp = 100_000;

export function stockfishGo(nodes: number, searchmove: string | undefined): string {
  return searchmove === undefined ? `go nodes ${nodes}` : `go nodes ${nodes} searchmoves ${searchmove}`;
}

export function stockfishScores(stockfish: UciEngine): StockfishScores {
  const known = new Map<string, Score>();
  return async (game, searchmove, nodes) => {
    const key = `${game.start}|${searchmove ?? "best"}|${nodes}`;
    const cached = known.get(key);
    if (cached !== undefined) {
      return cached;
    }
    await stockfish.newGame();
    const search = await stockfish.search(`position ${game.start}`, stockfishGo(nodes, searchmove));
    const score = finalScore(search.info);
    if (score === undefined) {
      throw new Error(`${stockfish.name} gave no exact score for ${searchmove ?? "its best move"} after ${game.start}`);
    }
    known.set(key, score);
    return score;
  };
}

function isMatedAgainst(score: Score): boolean {
  return score.kind === "mate" && score.moves <= 0;
}

function scoreValue(score: Score): number {
  return score.kind === "cp" ? score.cp : Math.sign(score.moves) * (mateValueCp - Math.abs(score.moves));
}

export function lossCp(best: Score, move: Score): number {
  return isMatedAgainst(move) ? Infinity : scoreValue(best) - scoreValue(move);
}

export function needsRescore(loss: number, lines: readonly number[]): boolean {
  return lines.some((line) => Math.abs(loss - line) <= rescoreMarginCp);
}

async function lossAt(score: StockfishScores, game: SetGame, move: NormalMove, nodes: number): Promise<Loss> {
  const bestScore = await score(game, undefined, nodes);
  const moveScore = await score(game, makeUci(move), nodes);
  return { moveScore, bestScore, loss: lossCp(bestScore, moveScore), nodes };
}

export async function judgeMove(
  score: StockfishScores,
  game: SetGame,
  move: NormalMove,
  nodes: number,
  lines: readonly number[],
): Promise<JudgedMove> {
  const first = await lossAt(score, game, move, nodes);
  const final = needsRescore(first.loss, lines) ? await lossAt(score, game, move, rescoreFactor * nodes) : first;
  return { move, first, final };
}

export function lossText(loss: number): string {
  return Number.isFinite(loss) ? `${Math.round(loss)}` : "mate";
}

export function scoreText(score: Score): string {
  return score.kind === "cp" ? `cp ${score.cp}` : `mate ${score.moves}`;
}
