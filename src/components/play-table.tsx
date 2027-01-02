"use client";

import type { Color } from "chessops/types";
import { useMemo, type RefObject } from "react";

import { formatClock } from "@/components/live-text";
import { MoveBoard } from "@/components/move-board";
import { GameControls, MoveInput } from "@/components/play-controls";
import { MoveList } from "@/components/play-moves";
import { ResultPanel } from "@/components/play-result";
import { playContent } from "@/content/play";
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
  readonly boardRef: RefObject<HTMLDivElement | null>;
};

export function PlayTable({ view, game, controller, boardRef }: PlayTableProps) {
  const line = useMemo(() => lineOf(game), [game]);
  const nodes = useMemo(() => nodesAlong(game.tree, game.path), [game.tree, game.path]);
  const position = line.current;
  const player = playerColor(game);
  const stoneColor = game.settings.stoneColor;
  const playerTurn = isPlayerTurn(game, line);
  const level = playContent.setup.levels[game.settings.level].label;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,32rem)_minmax(17rem,1fr)] md:gap-8">
      <div ref={boardRef} className="scroll-mt-[calc(var(--header-height)+0.5rem)] self-start">
        <MoveBoard
          label={copy.boardLabel(playContent.colors[position.turn])}
          position={position}
          ply={nodes.length}
          lastMove={nodes.at(-1)?.move}
          orientation={player}
          mover={player}
          canMove={playerTurn}
          locked={game.end !== undefined}
          onMove={controller.move}
          onPremove={controller.premove}
        />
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
            <MoveInput position={position} enabled={playerTurn} onMove={controller.move} />
          </>
        ) : (
          <ResultPanel game={game} end={game.end} record={view.record} controller={controller} />
        )}
      </div>
    </div>
  );
}
