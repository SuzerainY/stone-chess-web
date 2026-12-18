import type { Color, Square, SquareName } from "chessops/types";
import { makeSquare, parseSquare } from "chessops/util";

import type { PromotionRole } from "@/game/moves";

export const promotionChoiceOrder: readonly PromotionRole[] = ["queen", "knight", "rook", "bishop"];

const stepTowardOwnSide: Readonly<Record<Color, number>> = { white: -8, black: 8 };
const screenFlip: Readonly<Record<Color, number>> = { white: 56, black: 7 };

export type ColumnChoice = {
  readonly role: PromotionRole;
  readonly square: SquareName;
  readonly column: number;
  readonly row: number;
};

function choiceAt(to: Square, color: Color, orientation: Color, role: PromotionRole, index: number): ColumnChoice {
  const square = to + index * stepTowardOwnSide[color];
  const screen = square ^ screenFlip[orientation];
  return { role, square: makeSquare(square), column: screen & 7, row: screen >> 3 };
}

export function promotionColumn(to: SquareName, color: Color, orientation: Color): ColumnChoice[] {
  const target = parseSquare(to);
  return promotionChoiceOrder.map((role, index) => choiceAt(target, color, orientation, role, index));
}
