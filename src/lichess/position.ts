import type { ByColor, Color } from "./game";
import { isKeyOf, numberField, stringField, type JsonObject } from "./json";

type File = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h";
type Rank = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8";

export type Square = `${File}${Rank}`;

export type PromotionRole = "queen" | "rook" | "bishop" | "knight";

export type Move = {
  readonly from: Square;
  readonly to: Square;
  readonly promotion: PromotionRole | undefined;
};

export type Position = {
  readonly fen: string;
  readonly turn: Color;
  readonly ply: number;
  readonly lastMove: Move | undefined;
  readonly clocks: ByColor<number> | undefined;
};

const squarePattern = /^[a-h][1-8]$/;

function isSquare(value: string): value is Square {
  return squarePattern.test(value);
}

const promotionRoles: Readonly<Record<"q" | "r" | "b" | "n", PromotionRole>> = {
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
};

const noPromotion: Readonly<Record<"", undefined>> = { "": undefined };

export function parseUciMove(uci: string): Move | undefined {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const suffix = uci.slice(4);
  if (!isSquare(from) || !isSquare(to)) {
    return undefined;
  }
  if (isKeyOf(noPromotion, suffix)) {
    return { from, to, promotion: undefined };
  }
  return isKeyOf(promotionRoles, suffix) ? { from, to, promotion: promotionRoles[suffix] } : undefined;
}

const turns: Readonly<Record<"w" | "b", Color>> = { w: "white", b: "black" };
const turnPly: Readonly<Record<Color, number>> = { white: 0, black: 1 };

function plyOf(fullMoves: string | undefined, turn: Color): number | undefined {
  const moves = Number(fullMoves);
  return Number.isInteger(moves) && moves >= 1 ? (moves - 1) * 2 + turnPly[turn] : undefined;
}

function decodeClocks(json: JsonObject): ByColor<number> | undefined {
  const white = numberField(json, "wc");
  const black = numberField(json, "bc");
  return white === undefined || black === undefined ? undefined : { white, black };
}

export function decodePosition(json: JsonObject): Position | undefined {
  const fen = stringField(json, "fen");
  const fields = fen?.split(" ") ?? [];
  const turnKey = fields[1];
  const turn = isKeyOf(turns, turnKey) ? turns[turnKey] : undefined;
  const ply = turn === undefined ? undefined : plyOf(fields[5], turn);
  const uci = stringField(json, "lm");
  const lastMove = uci === undefined ? undefined : parseUciMove(uci);
  if (fen === undefined || turn === undefined || ply === undefined || (uci !== undefined && lastMove === undefined)) {
    return undefined;
  }
  return { fen, turn, ply, lastMove, clocks: decodeClocks(json) };
}
