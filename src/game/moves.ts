import { castlingSide, type Chess } from "chessops/chess";
import { parseSan } from "chessops/san";
import { SquareSet } from "chessops/squareSet";
import { isNormal, type NormalMove, type Role, type Square, type SquareName } from "chessops/types";
import { kingCastlesTo, parseSquare, parseUci } from "chessops/util";

export type PromotionRole = Extract<Role, "queen" | "rook" | "bishop" | "knight">;

export const promotionRoles: readonly PromotionRole[] = ["queen", "rook", "bishop", "knight"];

export function standardMove(position: Chess, move: NormalMove): NormalMove {
  const side = castlingSide(position, move);
  return side === undefined ? move : { from: move.from, to: kingCastlesTo(position.turn, side) };
}

function promotes(position: Chess, from: Square, to: Square): boolean {
  return position.board.pawn.has(from) && SquareSet.backranks().has(to);
}

export function needsPromotion(position: Chess, from: SquareName, to: SquareName): boolean {
  return promotes(position, parseSquare(from), parseSquare(to));
}

export function boardMove(position: Chess, from: SquareName, to: SquareName, promotion?: PromotionRole): NormalMove {
  return standardMove(position, { from: parseSquare(from), to: parseSquare(to), promotion });
}

function moveFromText(position: Chess, text: string): NormalMove | undefined {
  const move = parseSan(position, text) ?? parseUci(text.toLowerCase());
  return move !== undefined && isNormal(move) ? move : undefined;
}

export function legalMoveFromText(position: Chess, text: string): NormalMove | undefined {
  const move = moveFromText(position, text.trim());
  return move !== undefined && position.isLegal(move) ? standardMove(position, move) : undefined;
}

function movesTo(position: Chess, from: Square, to: Square): NormalMove[] {
  return promotes(position, from, to)
    ? promotionRoles.map((promotion) => ({ from, to, promotion }))
    : [standardMove(position, { from, to })];
}

export function legalMoves(position: Chess): NormalMove[] {
  return [...position.allDests()].flatMap(([from, dests]) => [...dests].flatMap((to) => movesTo(position, from, to)));
}

export function legalMoveCount(position: Chess): number {
  return [...position.allDests().values()].reduce((count, dests) => count + dests.size(), 0);
}
