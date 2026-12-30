import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { parseFen } from "chessops/fen";
import { SquareSet } from "chessops/squareSet";
import type { Square, SquareName } from "chessops/types";
import { parseSquare, squareFile, squareRank } from "chessops/util";
import { createElement } from "react";

import type { BoardMarks } from "@/archive/type-marks";
import { MarksAbove, MarksBelow } from "@/components/board-marks";

type LastMove = readonly [from: SquareName, to: SquareName];

const squareSize = 12.5;
const topRank = 7;

function place(square: Square) {
  return { left: `${squareFile(square) * squareSize}%`, top: `${(topRank - squareRank(square)) * squareSize}%` };
}

const darkSquares = [...SquareSet.darkSquares()].map((square) =>
  createElement("dark-square", { key: square, style: place(square) }),
);

function movedSquares(move: LastMove) {
  return move.map((name) => createElement("square", { key: name, className: "last-move", style: place(parseSquare(name)) }));
}

function pieces(fen: string) {
  return [...parseFen(fen).unwrap().board].map(([square, piece]) =>
    createElement("piece", {
      key: square,
      className: `${piece.color} ${piece.role}`,
      style: place(square),
    }),
  );
}

export function sideToMove(fen: string): string {
  const { turn } = parseFen(fen).unwrap();
  return turn === "white" ? "White" : "Black";
}

type MarkedBoard = { readonly marks: BoardMarks; readonly ids: string };

type StaticBoardProps = {
  readonly fen: string;
  readonly label: string;
  readonly lastMove?: LastMove | undefined;
  readonly marked?: MarkedBoard | undefined;
};

export function StaticBoard({ fen, label, lastMove, marked }: StaticBoardProps) {
  return (
    <div role="img" aria-label={label} className="cg-wrap still-board aspect-square w-full">
      {createElement(
        "cg-board",
        null,
        darkSquares,
        lastMove && movedSquares(lastMove),
        marked && <MarksBelow key="below" marks={marked.marks} ids={marked.ids} />,
        pieces(fen),
        marked && <MarksAbove key="above" marks={marked.marks} ids={marked.ids} />,
      )}
    </div>
  );
}
