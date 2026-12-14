"use client";

import dynamic from "next/dynamic";

import { useLichessWatch } from "@/components/lichess-watch";
import {
  boardLabel,
  botVisualRating,
  endAnnouncement,
  formatClock,
  gameResult,
  headerLine,
  sides,
  playingAnnouncement,
  resultLine,
  visualRating,
} from "@/components/live-text";
import { SiteLink } from "@/components/site-link";
import { lichessContent } from "@/content/lichess";
import type { ExternalLink } from "@/content/site";
import { gamePageUrl } from "@/lichess/endpoints";
import { opposite, type Player } from "@/lichess/game";
import type { FinishedGame, LiveGame as Game } from "@/lichess/shown-game";
import { shownGame, type WatchState } from "@/lichess/watch";

const ChessBoard = dynamic(() => import("@/components/chess-board"), {
  ssr: false,
  loading: () => <div className="size-full rounded-sm bg-muted" />,
});

const copy = lichessContent.live;
const linkClass = "font-medium text-foreground underline underline-offset-4";

type PlayerRowProps = {
  readonly player: Player;
  readonly rating: string;
  readonly clock: number | undefined;
  readonly active: boolean;
};

function PlayerRow({ player, rating, clock, active }: PlayerRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-1.5">
        {player.title === undefined ? null : (
          <span className="rounded-sm bg-muted px-1 font-mono text-[0.7rem] font-semibold">{player.title}</span>
        )}
        <span className="truncate font-medium">{player.name}</span>
        <span className="text-muted-foreground tabular-nums">{rating}</span>
      </span>
      {clock === undefined ? null : (
        <span
          className={`rounded-md px-2 py-0.5 font-mono tabular-nums ${active ? "bg-foreground text-background" : "bg-muted"}`}
        >
          {formatClock(clock)}
        </span>
      )}
    </div>
  );
}

function GameView({ game, finished }: { game: Game; finished: boolean }) {
  const { bot, opponent } = sides(game);
  const { botColor } = game.head;
  const opponentColor = opposite[botColor];
  const { clocks, turn, fen, ply, lastMove } = game.position;
  const activeColor = finished ? undefined : turn;

  return (
    <div className="mx-auto w-full max-w-[22rem]">
      <p className="text-center text-sm text-muted-foreground">{headerLine(game, copy)}</p>
      <PlayerRow player={opponent} rating={visualRating(opponent)} clock={clocks?.[opponentColor]} active={activeColor === opponentColor} />
      <div role="img" aria-label={boardLabel(game, finished, copy)} className="aspect-square w-full">
        <ChessBoard fen={fen} ply={ply} orientation={botColor} lastMove={lastMove} />
      </div>
      <PlayerRow player={bot} rating={botVisualRating(bot)} clock={clocks?.[botColor]} active={activeColor === botColor} />
      {finished || clocks === undefined ? null : (
        <p className="mt-1 text-center text-xs text-muted-foreground">{copy.delayNote}</p>
      )}
    </div>
  );
}

function CompactCard({ text, link }: { text: string | undefined; link: ExternalLink }) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
      <span className={text === undefined ? "invisible" : undefined}>{text ?? copy.idle}</span>
      <SiteLink href={link.href} className={linkClass}>
        {link.label}
      </SiteLink>
    </p>
  );
}

function LastGame({ game }: { game: FinishedGame }) {
  return (
    <>
      <GameView game={game} finished />
      <p className="mt-3 text-center font-medium">{resultLine(gameResult(game, copy))}</p>
      <GameLink game={game} label={copy.replay} />
    </>
  );
}

function PlayingNow({ state }: { state: WatchState }) {
  const gameId = state.board.kind === "elsewhere" || state.board.kind === "connecting" ? state.board.gameId : undefined;
  return gameId === undefined ? null : (
    <div className="mb-6">
      <CompactCard text={copy.playingNow} link={{ label: copy.watchLive, href: gamePageUrl(gameId, "white") }} />
    </div>
  );
}

function BoardContent({ state }: { state: WatchState }) {
  const shown = shownGame(state);
  switch (shown.kind) {
    case "none":
      return <CompactCard text={state.presence === undefined ? undefined : copy.idle} link={copy.recentGames} />;
    case "live":
      return (
        <>
          <GameView game={shown.game} finished={false} />
          <GameLink game={shown.game} label={copy.watchLive} />
        </>
      );
    case "last":
      return <LastGame game={shown.game} />;
  }
}

function GameLink({ game, label }: { game: Game; label: string }) {
  return (
    <p className="mt-3 text-center text-sm">
      <SiteLink href={gamePageUrl(game.head.id, game.head.botColor)} className={linkClass}>
        {label}
      </SiteLink>
    </p>
  );
}

function announcement(state: WatchState): string {
  const shown = shownGame(state);
  switch (shown.kind) {
    case "live":
      return playingAnnouncement(shown.game, copy);
    case "last":
      return shown.game.head.id === state.finishedGameId ? endAnnouncement(shown.game, copy) : "";
    case "none":
      return "";
  }
}

export function LiveGame() {
  const { state } = useLichessWatch();
  return (
    <section id="live" aria-labelledby="live-heading" className="mx-auto max-w-3xl px-6">
      <h2 id="live-heading" className="sr-only">
        {copy.heading}
      </h2>
      <PlayingNow state={state} />
      <BoardContent state={state} />
      <div aria-live="polite" className="sr-only">
        {announcement(state)}
      </div>
    </section>
  );
}
