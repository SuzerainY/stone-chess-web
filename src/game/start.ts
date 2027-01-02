import { Chess, isImpossibleCheck, isStandardMaterial } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { SquareSet } from "chessops/squareSet";
import { COLORS, type ByColor, type Square } from "chessops/types";

import { ruleEnd } from "./rules";

export type PositionProblem = "format" | "illegal" | "chess960";

export type StartProblem = PositionProblem | "gameOver";

type Parsed<Problem> =
  | { readonly kind: "ok"; readonly position: Chess }
  | { readonly kind: "error"; readonly problem: Problem };

export type ParsedPosition = Parsed<PositionProblem>;

export type StartPosition = Parsed<StartProblem>;

const homeKing: Readonly<ByColor<Square>> = { white: 4, black: 60 };

function hasStandardCastling(position: Chess): boolean {
  const rights = position.castles.castlingRights;
  return (
    rights.diff(SquareSet.corners()).isEmpty() &&
    COLORS.every(
      (color) =>
        rights.intersect(SquareSet.backrank(color)).isEmpty() || position.board.kingOf(color) === homeKing[color],
    )
  );
}

function failed<Problem extends StartProblem>(problem: Problem): Parsed<Problem> {
  return { kind: "error", problem };
}

function checkStandard(position: Chess): ParsedPosition {
  if (!isStandardMaterial(position) || isImpossibleCheck(position)) {
    return failed("illegal");
  }
  return hasStandardCastling(position) ? { kind: "ok", position } : failed("chess960");
}

export function parsePosition(fen: string): ParsedPosition {
  return parseFen(fen.trim()).unwrap(
    (setup) => Chess.fromSetup(setup).unwrap(checkStandard, () => failed("illegal")),
    () => failed("format"),
  );
}

function isOver(position: Chess): boolean {
  return ruleEnd({ positions: [position], current: position }) !== undefined;
}

export function parseStartPosition(fen: string): StartPosition {
  const parsed = parsePosition(fen);
  return parsed.kind === "ok" && isOver(parsed.position) ? failed("gameOver") : parsed;
}
