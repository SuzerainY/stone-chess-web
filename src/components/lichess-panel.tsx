"use client";

import dynamic from "next/dynamic";

import { BoardFrame } from "@/components/board-frame";
import { GameDetails } from "@/components/game-details";
import { LichessActions } from "@/components/lichess-actions";
import { LichessHeader } from "@/components/lichess-header";
import { boardLabel, endAnnouncement, playingAnnouncement } from "@/components/live-text";
import { Card } from "@/components/ui/card";
import { useLichessWatch } from "@/components/use-lichess-watch";
import { lichessContent } from "@/content/lichess";
import type { LichessSnapshot } from "@/lichess/snapshot";
import { cardView, type ShownGame } from "@/lichess/watch";

const ChessBoard = dynamic(() => import("@/components/chess-board"), {
  ssr: false,
  loading: () => <div className="size-full rounded-sm bg-muted" />,
});

const copy = lichessContent.live;
const startingFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function GameBoard({ shown }: { shown: ShownGame }) {
  const view =
    shown.kind === "none"
      ? { key: "start", label: copy.speech.startingPosition, fen: startingFen, ply: 0, orientation: "white" as const }
      : {
          key: shown.game.head.id,
          label: boardLabel(shown.game, shown.kind === "last", copy),
          fen: shown.game.position.fen,
          ply: shown.game.position.ply,
          orientation: shown.game.head.botColor,
        };
  const lastMove = shown.kind === "none" ? undefined : shown.game.position.lastMove;
  return (
    <div className="mx-auto w-full max-w-[28rem] md:max-w-none">
      <BoardFrame orientation={view.orientation}>
        <div role="img" aria-label={view.label} className="aspect-square w-full">
          <ChessBoard key={view.key} fen={view.fen} ply={view.ply} orientation={view.orientation} lastMove={lastMove} />
        </div>
      </BoardFrame>
    </div>
  );
}

function announcement(shown: ShownGame, finishedGameId: string | undefined): string {
  switch (shown.kind) {
    case "live":
      return playingAnnouncement(shown.game, copy);
    case "last":
      return shown.game.head.id === finishedGameId ? endAnnouncement(shown.game, copy) : "";
    case "none":
      return "";
  }
}

export function LichessPanel({ snapshot }: { snapshot: LichessSnapshot }) {
  const { state, profile } = useLichessWatch(snapshot);
  const { presence, shown, elsewhereGameId } = cardView(state);
  return (
    <Card className="gap-6 px-4 py-5 sm:px-6 sm:py-6">
      <LichessHeader profile={profile} presence={presence} />
      <div className="grid gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] md:gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <GameBoard shown={shown} />
        <div className="flex min-w-0 flex-col gap-4">
          <GameDetails shown={shown} elsewhereGameId={elsewhereGameId} presence={presence} />
          <div className="mt-auto pt-2">
            <LichessActions presence={presence} shown={shown} />
          </div>
        </div>
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement(shown, state.finishedGameId)}
      </div>
    </Card>
  );
}
