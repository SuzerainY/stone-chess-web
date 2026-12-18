"use client";

import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { Chessground } from "@lichess-org/chessground";
import type { Api } from "@lichess-org/chessground/api";
import type { Dests, Key } from "@lichess-org/chessground/types";
import type { Color } from "chessops/types";
import { useEffect, useRef } from "react";

import { animatesMove } from "@/components/board-animation";
import { useReducedMotion } from "@/components/use-reduced-motion";

type PlayBoardProps = {
  readonly fen: string;
  readonly ply: number;
  readonly orientation: Color;
  readonly turnColor: Color;
  readonly movable: Color | undefined;
  readonly dests: Dests;
  readonly lastMove: Key[] | undefined;
  readonly check: boolean;
  readonly revision: number;
  readonly onMove: (from: Key, to: Key) => void;
};

export function PlayBoard({
  fen,
  ply,
  orientation,
  turnColor,
  movable,
  dests,
  lastMove,
  check,
  revision,
  onMove,
}: PlayBoardProps) {
  const element = useRef<HTMLDivElement>(null);
  const board = useRef<Api>(undefined);
  const shownPly = useRef<number>(undefined);
  const latestOnMove = useRef(onMove);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    latestOnMove.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (element.current === null) {
      return;
    }
    const api = Chessground(element.current, {
      coordinates: true,
      premovable: { enabled: false },
      movable: {
        free: false,
        showDests: true,
        events: { after: (from, to) => latestOnMove.current(from, to) },
      },
    });
    board.current = api;
    shownPly.current = undefined;
    return () => {
      api.destroy();
      board.current = undefined;
    };
  }, []);

  useEffect(() => {
    board.current?.set({
      fen,
      orientation,
      turnColor,
      check,
      lastMove,
      movable: { color: movable, dests },
      animation: { enabled: animatesMove(shownPly.current, ply, reducedMotion) },
    });
    shownPly.current = ply;
  }, [fen, ply, orientation, turnColor, movable, dests, lastMove, check, revision, reducedMotion]);

  return <div ref={element} className="size-full" />;
}
