import type { Chess } from "chessops/chess";
import { makeFen } from "chessops/fen";
import type { Color, NormalMove } from "chessops/types";
import { opposite } from "chessops/util";

export type Line = {
  readonly positions: readonly Chess[];
  readonly current: Chess;
};

export type DrawRule = "stalemate" | "insufficientMaterial" | "fiftyMoves" | "threefold";

export type RuleEnd =
  | { readonly reason: "checkmate"; readonly winner: Color }
  | { readonly reason: DrawRule; readonly winner: undefined };

export type TimeoutEnd = { readonly reason: "timeout"; readonly winner: Color | undefined };

export const fiftyMoveHalfmoves = 100;
export const repetitionsToDraw = 3;

function played(position: Chess, move: NormalMove): Chess {
  const next = position.clone();
  next.play(move);
  return next;
}

export function replay(start: Chess, moves: readonly NormalMove[]): Line {
  const positions = [start];
  let current = start;
  for (const move of moves) {
    current = played(current, move);
    positions.push(current);
  }
  return { positions, current };
}

export function extend(line: Line, move: NormalMove): Line {
  const current = played(line.current, move);
  return { positions: [...line.positions, current], current };
}

export function repetitionKey(position: Chess): string {
  return makeFen(position.toSetup(), { epd: true });
}

function repetitions(line: Line): number {
  const key = repetitionKey(line.current);
  return line.positions.filter((position) => repetitionKey(position) === key).length;
}

const drawRules: readonly DrawRule[] = ["stalemate", "insufficientMaterial", "fiftyMoves", "threefold"];

const drawTests: Readonly<Record<DrawRule, (line: Line) => boolean>> = {
  stalemate: (line) => line.current.isStalemate(),
  insufficientMaterial: (line) => line.current.isInsufficientMaterial(),
  fiftyMoves: (line) => line.current.halfmoves >= fiftyMoveHalfmoves,
  threefold: (line) => repetitions(line) >= repetitionsToDraw,
};

export function ruleEnd(line: Line): RuleEnd | undefined {
  if (line.current.isCheckmate()) {
    return { reason: "checkmate", winner: opposite(line.current.turn) };
  }
  const rule = drawRules.find((draw) => drawTests[draw](line));
  return rule === undefined ? undefined : { reason: rule, winner: undefined };
}

export function timeoutEnd(position: Chess, flagged: Color): TimeoutEnd {
  const opponent = opposite(flagged);
  return { reason: "timeout", winner: position.hasInsufficientMaterial(opponent) ? undefined : opponent };
}
