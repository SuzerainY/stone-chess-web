import type { Chess } from "chessops/chess";
import { ROLES, type ByRole, type Color } from "chessops/types";
import { opposite } from "chessops/util";

import type { Line } from "@/game/rules";

import { materialCp, pieceCp, sideMaterialCp } from "./horizon";
import { convertsWonGames, type Strength } from "./levels";

export const conversionGo = "go nodes 50000";

export const conversionLeads = { anyPhaseCp: 1500, endingCp: 1000, piecelessCp: 500, stayCp: 700 } as const;

export const endingLimits = { opponentPiecesCp: 500, phase: 8 } as const;

const phaseWeight: Readonly<ByRole<number>> = { pawn: 0, knight: 1, bishop: 1, rook: 2, queen: 4, king: 0 };

export function materialPhase(position: Chess): number {
  return ROLES.reduce((sum, role) => sum + phaseWeight[role] * position.board[role].size(), 0);
}

function piecesCp(position: Chess, color: Color): number {
  return sideMaterialCp(position, color) - pieceCp.pawn * position.board.pieces(color, "pawn").size();
}

export function entersConversion(position: Chess, mover: Color): boolean {
  const lead = materialCp(position, mover);
  const opponentPieces = piecesCp(position, opposite(mover));
  const ending = opponentPieces <= endingLimits.opponentPiecesCp || materialPhase(position) <= endingLimits.phase;
  return (
    lead >= conversionLeads.anyPhaseCp ||
    (lead >= conversionLeads.endingCp && ending) ||
    (opponentPieces === 0 && lead >= conversionLeads.piecelessCp)
  );
}

export function inConversion(line: Line, mover: Color): boolean {
  return line.positions
    .filter((position) => position.turn === mover)
    .reduce(
      (converting, position) =>
        entersConversion(position, mover) || (converting && materialCp(position, mover) >= conversionLeads.stayCp),
      false,
    );
}

export function convertsNow(strength: Strength, line: Line): boolean {
  return convertsWonGames[strength.kind] && inConversion(line, line.current.turn);
}
