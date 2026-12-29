import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { parseFen } from "chessops/fen";
import { squareFile, squareRank } from "chessops/util";
import { createElement } from "react";

const squareSize = 12.5;
const topRank = 7;

function pieces(fen: string) {
  return [...parseFen(fen).unwrap().board].map(([square, piece]) =>
    createElement("piece", {
      key: square,
      className: `${piece.color} ${piece.role}`,
      style: { left: `${squareFile(square) * squareSize}%`, top: `${(topRank - squareRank(square)) * squareSize}%` },
    }),
  );
}

export function sideToMove(fen: string): string {
  const { turn } = parseFen(fen).unwrap();
  return turn === "white" ? "White" : "Black";
}

export function StaticBoard({ fen, label }: { fen: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="cg-wrap aspect-square w-full overflow-hidden rounded-md">
      {createElement("cg-board", null, pieces(fen))}
    </div>
  );
}
