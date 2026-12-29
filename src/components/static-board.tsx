import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { parseFen } from "chessops/fen";
import type { Square, SquareName } from "chessops/types";
import { parseSquare, squareFile, squareRank } from "chessops/util";
import { createElement } from "react";

type LastMove = readonly [from: SquareName, to: SquareName];

const squareSize = 12.5;
const topRank = 7;

function place(square: Square) {
  return { left: `${squareFile(square) * squareSize}%`, top: `${(topRank - squareRank(square)) * squareSize}%` };
}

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

export function StaticBoard({ fen, label, lastMove }: { fen: string; label: string; lastMove?: LastMove | undefined }) {
  return (
    <div role="img" aria-label={label} className="cg-wrap aspect-square w-full overflow-hidden rounded-md">
      {createElement("cg-board", null, lastMove && movedSquares(lastMove), pieces(fen))}
    </div>
  );
}
