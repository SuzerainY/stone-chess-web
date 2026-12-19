import type { Board } from "chessops/board";
import type { Position } from "chessops/chess";
import { COLORS, ROLES, type ByColor, type Color, type Role } from "chessops/types";
import { opposite } from "chessops/util";

import { sideView, type Score } from "@/engine/score";

export type DrawOfferStatus = "none" | "considering" | "declined";

export type DrawOffer = {
  readonly position: Position;
  readonly stoneColor: Color;
  readonly clockMs: ByColor<number> | undefined;
};

export const drawAcceptanceCp = -30;

export const openingOverAtFullmove = 20;

export const openingOverAtMaterialWeight = 12;

export const levelEndingDrawCeilingCp = 20;

export const levelEndingMaxPawns = 4;

export const levelEndingMaxTimeOdds = 2;

export const drawCheckNodes = 50_000;

export const drawCheckGo = `go nodes ${drawCheckNodes}`;

const pieceSetLetter: Readonly<Record<Role, string>> = {
  pawn: "",
  knight: "m",
  bishop: "m",
  rook: "R",
  queen: "Q",
  king: "",
};

const levelEndingPieceSets: ReadonlySet<string> = new Set(["R", "m", "mm"]);

function pieceSet(board: Board, color: Color): string {
  return ROLES.map((role) => pieceSetLetter[role].repeat(board.pieces(color, role).size())).join("");
}

function hasLevelPieces(board: Board): boolean {
  const white = pieceSet(board, "white");
  return white === pieceSet(board, "black") && levelEndingPieceSets.has(white);
}

function hasFewPawns(board: Board): boolean {
  return COLORS.every((color) => board.pieces(color, "pawn").size() <= levelEndingMaxPawns);
}

export function isLevelEnding(board: Board): boolean {
  return hasLevelPieces(board) && hasFewPawns(board);
}

const materialWeight: Readonly<Record<Role, number>> = {
  pawn: 0,
  knight: 1,
  bishop: 1,
  rook: 2,
  queen: 4,
  king: 0,
};

export function materialOnBoard(board: Board): number {
  return ROLES.reduce((total, role) => total + materialWeight[role] * board[role].size(), 0);
}

export function isOpeningOver(position: Position): boolean {
  return (
    position.fullmoves >= openingOverAtFullmove || materialOnBoard(position.board) <= openingOverAtMaterialWeight
  );
}

function isBeingMated(own: Score): boolean {
  return own.kind === "mate" && own.moves < 0;
}

function isLosingOnScore(own: Score): boolean {
  return own.kind === "cp" && own.cp <= drawAcceptanceCp;
}

function acceptsLosing(own: Score, offer: DrawOffer): boolean {
  return isBeingMated(own) || (isLosingOnScore(own) && isOpeningOver(offer.position));
}

function isLevelScore(own: Score): boolean {
  return own.kind === "cp" && own.cp <= levelEndingDrawCeilingCp;
}

function isWithinTimeOdds(clockMs: ByColor<number> | undefined, stoneColor: Color): boolean {
  return clockMs === undefined || clockMs[stoneColor] <= levelEndingMaxTimeOdds * clockMs[opposite(stoneColor)];
}

function acceptsLevelEnding(own: Score, offer: DrawOffer): boolean {
  return isLevelScore(own) && isLevelEnding(offer.position.board) && isWithinTimeOdds(offer.clockMs, offer.stoneColor);
}

export function acceptsDraw(whiteScore: Score | undefined, offer: DrawOffer): boolean {
  if (whiteScore === undefined) {
    return false;
  }
  const own = sideView(whiteScore, offer.stoneColor);
  return acceptsLosing(own, offer) || acceptsLevelEnding(own, offer);
}
