import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { parseFen } from "chessops/fen";
import { SquareSet } from "chessops/squareSet";
import type { Square, SquareName } from "chessops/types";
import { parseSquare, squareFile, squareRank } from "chessops/util";
import { createElement, type ReactElement } from "react";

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

const files = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const ranks = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;
const coordinateText = "text-[10px] leading-none text-muted-foreground tabular-nums select-none";

function Coordinated({ board }: { board: ReactElement }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-1">
      <div aria-hidden="true" className={`flex flex-col ${coordinateText}`}>
        {ranks.map((rank) => (
          <span key={rank} className="flex flex-1 items-center">
            {rank}
          </span>
        ))}
      </div>
      {board}
      <span />
      <div aria-hidden="true" className={`mt-1 flex ${coordinateText}`}>
        {files.map((file) => (
          <span key={file} className="flex-1 text-center">
            {file}
          </span>
        ))}
      </div>
    </div>
  );
}

type MarkedBoard = { readonly marks: BoardMarks; readonly ids: string };

type StaticBoardProps = {
  readonly fen: string;
  readonly label: string;
  readonly lastMove?: LastMove | undefined;
  readonly marked?: MarkedBoard | undefined;
  readonly coordinates?: boolean;
};

export function StaticBoard({ coordinates = false, ...props }: StaticBoardProps) {
  const board = <Board {...props} />;
  return coordinates ? <Coordinated board={board} /> : board;
}

function Board({ fen, label, lastMove, marked }: Omit<StaticBoardProps, "coordinates">) {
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
