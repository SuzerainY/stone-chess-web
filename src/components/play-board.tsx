"use client";

import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chess-board.css";

import { Chessground } from "@lichess-org/chessground";
import type { Api } from "@lichess-org/chessground/api";
import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Dests, Key } from "@lichess-org/chessground/types";
import { chessgroundMove } from "chessops/compat";
import type { Color, NormalMove } from "chessops/types";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref, type RefObject } from "react";

import { animatesMove } from "@/components/board-animation";
import { clearsPremove, premoveAction, type PremoveAction } from "@/components/premove";
import { useReducedMotion } from "@/components/use-reduced-motion";

export type BoardEvents = {
  readonly onMove: (from: Key, to: Key) => void;
  readonly onPremove: (from: Key, to: Key) => void;
  readonly onPremoveSet: (from: Key, to: Key) => void;
  readonly onPremoveUnset: () => void;
};

export type PlayBoardHandle = {
  readonly cancelPremove: () => void;
};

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
  readonly events: BoardEvents;
  readonly arrow: NormalMove | undefined;
  readonly ref: Ref<PlayBoardHandle>;
};

function playPremove(api: Api, events: BoardEvents) {
  const premove = api.state.premovable.current;
  if (premove !== undefined && api.playPremove()) {
    events.onPremove(premove[0], premove[1]);
  }
}

const premoveSteps: Readonly<Record<PremoveAction, (api: Api, events: BoardEvents) => void>> = {
  play: playPremove,
  cancel: (api) => api.cancelPremove(),
  keep: () => undefined,
};

function useEscapeClearsPremove(board: RefObject<Api | undefined>) {
  useEffect(() => {
    function clearOnEscape(event: KeyboardEvent) {
      if (clearsPremove(event.key, event.defaultPrevented)) {
        board.current?.cancelPremove();
      }
    }
    document.addEventListener("keydown", clearOnEscape);
    return () => document.removeEventListener("keydown", clearOnEscape);
  }, [board]);
}

function arrowShapes(move: NormalMove | undefined): DrawShape[] {
  const [orig, dest] = move === undefined ? [] : chessgroundMove(move);
  return orig === undefined ? [] : [{ orig, dest, brush: "paleBlue" }];
}

function mountBoard(element: HTMLElement, events: RefObject<BoardEvents>): Api {
  return Chessground(element, {
    coordinates: false,
    premovable: {
      enabled: true,
      events: {
        set: (from, to) => events.current.onPremoveSet(from, to),
        unset: () => events.current.onPremoveUnset(),
      },
    },
    movable: {
      free: false,
      showDests: true,
      events: {
        after: (from, to, metadata) => {
          if (!metadata.premove) {
            events.current.onMove(from, to);
          }
        },
      },
    },
  });
}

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
  events,
  arrow,
  ref,
}: PlayBoardProps) {
  const element = useRef<HTMLDivElement>(null);
  const board = useRef<Api>(undefined);
  const shownPly = useRef<number>(undefined);
  const latestEvents = useRef(events);
  const reducedMotion = useReducedMotion();

  useImperativeHandle(ref, () => ({ cancelPremove: () => board.current?.cancelPremove() }), []);
  useEscapeClearsPremove(board);

  useLayoutEffect(() => {
    latestEvents.current = events;
  }, [events]);

  useLayoutEffect(() => {
    if (element.current === null) {
      return;
    }
    const api = mountBoard(element.current, latestEvents);
    board.current = api;
    shownPly.current = undefined;
    return () => {
      api.destroy();
      board.current = undefined;
    };
  }, []);

  useLayoutEffect(() => {
    const api = board.current;
    if (api === undefined) {
      return;
    }
    api.set({
      fen,
      orientation,
      turnColor,
      check,
      lastMove,
      movable: { color: movable, dests },
      animation: { enabled: animatesMove(shownPly.current, ply, reducedMotion) },
    });
    const action = premoveAction(shownPly.current, ply, turnColor, movable);
    shownPly.current = ply;
    premoveSteps[action](api, latestEvents.current);
  }, [fen, ply, orientation, turnColor, movable, dests, lastMove, check, revision, reducedMotion]);

  useLayoutEffect(() => {
    board.current?.setAutoShapes(arrowShapes(arrow));
  }, [arrow]);

  return <div ref={element} className="size-full" />;
}
