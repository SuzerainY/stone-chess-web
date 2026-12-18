import { Chess, isImpossibleCheck, isStandardMaterial } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { SquareSet } from "chessops/squareSet";
import { COLORS, type ByColor, type Square } from "chessops/types";

import { ruleEnd } from "./rules";

export type StartProblem = "format" | "illegal" | "chess960" | "gameOver";

export type StartPosition =
  | { readonly kind: "ok"; readonly position: Chess }
  | { readonly kind: "error"; readonly problem: StartProblem };

type PlayabilityProblem = Exclude<StartProblem, "format">;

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

const playabilityProblems: readonly PlayabilityProblem[] = ["illegal", "chess960", "gameOver"];

const playabilityTests: Readonly<Record<PlayabilityProblem, (position: Chess) => boolean>> = {
  illegal: (position) => !isStandardMaterial(position) || isImpossibleCheck(position),
  chess960: (position) => !hasStandardCastling(position),
  gameOver: (position) => ruleEnd({ positions: [position], current: position }) !== undefined,
};

function failed(problem: StartProblem): StartPosition {
  return { kind: "error", problem };
}

function checkPlayable(position: Chess): StartPosition {
  const problem = playabilityProblems.find((candidate) => playabilityTests[candidate](position));
  return problem === undefined ? { kind: "ok", position } : failed(problem);
}

export function parseStartPosition(fen: string): StartPosition {
  return parseFen(fen.trim()).unwrap(
    (setup) => Chess.fromSetup(setup).unwrap(checkPlayable, () => failed("illegal")),
    () => failed("format"),
  );
}
