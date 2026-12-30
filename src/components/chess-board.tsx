"use client";

import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { Chessground } from "@lichess-org/chessground";
import type { Api } from "@lichess-org/chessground/api";
import { useEffect, useRef } from "react";

import { animatesMove } from "@/components/board-animation";
import { useReducedMotion } from "@/components/use-reduced-motion";
import type { Color } from "@/lichess/game";
import type { Move } from "@/lichess/position";

const emptyBoard = "8/8/8/8/8/8/8/8";

type ChessBoardProps = {
  readonly fen: string;
  readonly ply: number;
  readonly orientation: Color;
  readonly lastMove: Move | undefined;
};

export default function ChessBoard({ fen, ply, orientation, lastMove }: ChessBoardProps) {
  const element = useRef<HTMLDivElement>(null);
  const board = useRef<Api>(undefined);
  const shownPly = useRef<number>(undefined);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (element.current === null) {
      return;
    }
    const api = Chessground(element.current, { fen: emptyBoard, orientation, viewOnly: true, coordinates: false });
    board.current = api;
    shownPly.current = undefined;
    return () => {
      api.destroy();
      board.current = undefined;
    };
  }, [orientation]);

  useEffect(() => {
    board.current?.set({
      fen,
      lastMove: lastMove === undefined ? undefined : [lastMove.from, lastMove.to],
      animation: { enabled: animatesMove(shownPly.current, ply, reducedMotion) },
    });
    shownPly.current = ply;
  }, [fen, ply, lastMove, reducedMotion, orientation]);

  return <div ref={element} className="size-full" />;
}
