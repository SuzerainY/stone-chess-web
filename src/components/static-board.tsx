import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { parseFen } from "chessops/fen";
import { SquareSet } from "chessops/squareSet";
import type { Color, Square, SquareName } from "chessops/types";
import { makeSquare } from "chessops/util";
import { createElement } from "react";

import type { BoardData } from "@/archive/board";
import { BoardFrame } from "@/components/board-frame";
import { MarksAbove, MarksBelow, squareCorner } from "@/components/board-marks";

const squareSize = 12.5;

function place(square: SquareName, orientation: Color) {
  const { x, y } = squareCorner(square, orientation);
  return { left: `${x * squareSize}%`, top: `${y * squareSize}%` };
}

const name = (square: Square): SquareName => makeSquare(square);

function darkSquares(orientation: Color) {
  return [...SquareSet.darkSquares()].map((square) =>
    createElement("dark-square", { key: square, style: place(name(square), orientation) }),
  );
}

function movedSquares(move: readonly SquareName[], orientation: Color) {
  return move.map((square) =>
    createElement("square", { key: square, className: "last-move", style: place(square, orientation) }),
  );
}

function pieces(fen: string, orientation: Color) {
  return [...parseFen(fen).unwrap().board].map(([square, piece]) =>
    createElement("piece", {
      key: square,
      className: `${piece.color} ${piece.role}`,
      style: place(name(square), orientation),
    }),
  );
}

export function StaticBoard({ board, label, ids }: { board: BoardData; label: string; ids: string }) {
  const orientation = board.orientation ?? "white";
  const layers = { marks: board.marks ?? [], arrows: board.arrows ?? [], orientation, ids };
  return (
    <BoardFrame orientation={orientation}>
      <div role="img" aria-label={label} className="cg-wrap still-board aspect-square w-full">
        {createElement(
          "cg-board",
          null,
          darkSquares(orientation),
          board.lastMove && movedSquares(board.lastMove, orientation),
          <MarksBelow key="below" {...layers} />,
          pieces(board.fen, orientation),
          <MarksAbove key="above" {...layers} />,
        )}
      </div>
    </BoardFrame>
  );
}
