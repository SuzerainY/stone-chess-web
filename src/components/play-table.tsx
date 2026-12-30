"use client";

import type { Dests, Key } from "@lichess-org/chessground/types";
import { makeFen } from "chessops/fen";
import { chessgroundDests, chessgroundMove } from "chessops/compat";
import type { Color, NormalMove, SquareName } from "chessops/types";
import { useMemo, useRef, useState } from "react";

import { formatClock } from "@/components/live-text";
import { BoardFrame } from "@/components/board-frame";
import { PlayBoard, type BoardEvents, type PlayBoardHandle } from "@/components/play-board";
import { GameControls, MoveInput } from "@/components/play-controls";
import { MoveList } from "@/components/play-moves";
import { PromotionPicker } from "@/components/play-promotion";
import { ResultPanel } from "@/components/play-result";
import {
  boardMoveStep,
  noPick,
  picked,
  premoveCleared,
  premoveSet,
  type PromotionPick,
} from "@/components/promotion-pick";
import { playContent } from "@/content/play";
import { boardMove, needsPromotion, type PromotionRole } from "@/game/moves";
import { nodesAlong } from "@/game/tree";
import { remainingMs, type Clock } from "@/play/clock";
import type { PlayController, PlayView } from "@/play/controller";
import {
  canOfferDraw,
  isPlayerTurn,
  isStoneTurn,
  lineOf,
  playerColor,
  takebackPlies,
  type PlayGame,
} from "@/play/game";

const copy = playContent.game;
const noDests: Dests = new Map();

function isSquare(key: Key): key is SquareName {
  return key !== "a0";
}

type PlayerLineProps = {
  readonly name: string;
  readonly clock: Clock | undefined;
  readonly color: Color;
  readonly now: number;
};

function PlayerLine({ name, clock, color, now }: PlayerLineProps) {
  const running = clock?.running === color;
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="font-medium">{name}</span>
      {clock === undefined ? null : (
        <span
          className={`font-mono text-2xl tabular-nums ${running ? "text-foreground" : "text-muted-foreground"}`}
        >
          {formatClock(remainingMs(clock, color, now) / 1000)}
        </span>
      )}
    </div>
  );
}

type Picking = Extract<PromotionPick, { readonly kind: "picking" }>;

function showsPicker(pick: PromotionPick, playerTurn: boolean): pick is Picking {
  return pick.kind === "picking" && (pick.premove || playerTurn);
}

function visitorPieces(game: PlayGame, pick: PromotionPick): Color | undefined {
  const picksNormalMove = pick.kind === "picking" && !pick.premove;
  return game.end === undefined && !picksNormalMove ? playerColor(game) : undefined;
}

function statusText(playerTurn: boolean, stoneTurn: boolean): string {
  if (playerTurn) {
    return copy.yourMove;
  }
  return stoneTurn ? copy.stoneThinking : "";
}

type PlayTableProps = {
  readonly view: PlayView;
  readonly game: PlayGame;
  readonly controller: PlayController;
};

export function PlayTable({ view, game, controller }: PlayTableProps) {
  const [pick, setPick] = useState<PromotionPick>(noPick);
  const [revision, setRevision] = useState(0);
  const board = useRef<PlayBoardHandle>(null);
  const line = useMemo(() => lineOf(game), [game]);
  const nodes = useMemo(() => nodesAlong(game.tree, game.path), [game.tree, game.path]);
  const position = line.current;
  const player = playerColor(game);
  const stoneColor = game.settings.stoneColor;
  const playerTurn = isPlayerTurn(game, line);
  const dests = useMemo(() => (playerTurn ? chessgroundDests(position) : noDests), [playerTurn, position]);
  const lastNode = nodes.at(-1);
  const lastMove = useMemo(() => (lastNode === undefined ? undefined : chessgroundMove(lastNode.move)), [lastNode]);
  const level = playContent.setup.levels[game.settings.level].label;

  function playBoardMove(from: Key, to: Key, play: (move: NormalMove) => void) {
    if (!isSquare(from) || !isSquare(to)) {
      return;
    }
    const step = boardMoveStep(pick, from, to, needsPromotion(position, from, to));
    if (step.kind === "pick") {
      setPick(step.pick);
      return;
    }
    setPick(noPick);
    play(boardMove(position, from, to, step.role));
  }

  const events: BoardEvents = {
    onMove: (from, to) => playBoardMove(from, to, controller.move),
    onPremove: (from, to) => playBoardMove(from, to, controller.premove),
    onPremoveSet: (from, to) => {
      if (isSquare(from) && isSquare(to)) {
        setPick(premoveSet(from, to, needsPromotion(position, from, to)));
      }
    },
    onPremoveUnset: () => setPick(premoveCleared),
  };

  function promote(role: PromotionRole) {
    setPick(picked(pick, role));
    if (pick.kind === "picking" && !pick.premove) {
      controller.move(boardMove(position, pick.from, pick.to, role));
    }
  }

  function cancelPromotion() {
    setPick(noPick);
    board.current?.cancelPremove();
    setRevision((count) => count + 1);
  }

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,32rem)_minmax(17rem,1fr)] md:gap-8">
      <div className="self-start">
        <BoardFrame orientation={player}>
          <div className="relative isolate">
            <div
              role="img"
              aria-label={copy.boardLabel(playContent.colors[position.turn])}
              className="aspect-square w-full"
            >
              <PlayBoard
                fen={makeFen(position.toSetup())}
                ply={nodes.length}
                orientation={player}
                turnColor={position.turn}
                movable={visitorPieces(game, pick)}
                dests={dests}
                lastMove={lastMove}
                check={position.isCheck()}
                revision={revision}
                events={events}
                ref={board}
              />
            </div>
            {showsPicker(pick, playerTurn) ? (
              <PromotionPicker
                to={pick.to}
                color={player}
                orientation={player}
                onPick={promote}
                onCancel={cancelPromotion}
              />
            ) : null}
          </div>
        </BoardFrame>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <PlayerLine name={copy.stone(level)} clock={game.clock} color={stoneColor} now={view.now} />
        <MoveList
          firstMove={game.tree.start.fullmoves}
          firstTurn={game.tree.start.turn}
          sans={nodes.map((node) => node.san)}
        />
        <PlayerLine name={copy.you} clock={game.clock} color={player} now={view.now} />
        <p className="min-h-5 text-sm text-muted-foreground">{statusText(playerTurn, isStoneTurn(game, line))}</p>
        {view.engine === "failed" ? <p className="text-sm text-destructive">{playContent.engineFailed}</p> : null}
        {game.end === undefined ? (
          <>
            <GameControls
              controller={controller}
              canTakeBack={takebackPlies(game, line) > 0}
              canOfferDraw={canOfferDraw(game, line) && view.drawOffer !== "considering" && view.engine !== "failed"}
              drawOffer={view.drawOffer}
            />
            <MoveInput position={position} enabled={playerTurn} controller={controller} />
          </>
        ) : (
          <ResultPanel game={game} end={game.end} record={view.record} controller={controller} />
        )}
      </div>
    </div>
  );
}
