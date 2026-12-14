import { gameResult, metaLine, moveLine, playedLine, resultLine } from "@/components/live-text";
import { PlayersTable } from "@/components/players-table";
import { SiteLink } from "@/components/site-link";
import { lichessContent } from "@/content/lichess";
import { gamePageUrl } from "@/lichess/endpoints";
import { shownOpening } from "@/lichess/opening";
import type { FinishedGame, LiveGame } from "@/lichess/shown-game";
import type { Board, Presence, ShownGame } from "@/lichess/watch";

const copy = lichessContent.live;
const linkClass = "font-medium text-foreground underline underline-offset-4";
const labelClass = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

function GameFacts({ game, finished }: { game: LiveGame; finished: boolean }) {
  const opening = shownOpening(game.opening, game.position.ply);
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      <p>{metaLine(game, copy)}</p>
      <p>{moveLine(game.position, finished, copy)}</p>
      {opening === undefined ? null : <p className="text-foreground">{opening}</p>}
    </div>
  );
}

function LiveDetails({ game }: { game: LiveGame }) {
  return (
    <>
      <p className={labelClass}>{copy.liveLabel}</p>
      <div>
        <PlayersTable game={game} />
        {game.position.clocks === undefined ? null : (
          <p className="mt-1 text-xs text-muted-foreground">{copy.clockNote}</p>
        )}
      </div>
      <GameFacts game={game} finished={false} />
    </>
  );
}

function LastGameDetails({ game }: { game: FinishedGame }) {
  return (
    <>
      <p className={labelClass}>{copy.lastGameLabel}</p>
      <PlayersTable game={game} />
      <p className="font-medium">{resultLine(gameResult(game, copy))}</p>
      <GameFacts game={game} finished />
      <p className="text-sm text-muted-foreground">{playedLine(game.head.createdAt, copy)}</p>
    </>
  );
}

function playingElsewhereId(board: Board): string | undefined {
  return board.kind === "elsewhere" || board.kind === "connecting" ? board.gameId : undefined;
}

function PlayingNow({ board }: { board: Board }) {
  const gameId = playingElsewhereId(board);
  return gameId === undefined ? null : (
    <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
      {copy.playingNow}{" "}
      <SiteLink href={gamePageUrl(gameId, "white")} className={linkClass}>
        {copy.watchLive}
      </SiteLink>
    </p>
  );
}

function idleText(presence: Presence | undefined): string | undefined {
  return presence === "online" || presence === "offline" ? copy.idle : undefined;
}

type GameDetailsProps = {
  readonly shown: ShownGame;
  readonly board: Board;
  readonly presence: Presence | undefined;
};

export function GameDetails({ shown, board, presence }: GameDetailsProps) {
  switch (shown.kind) {
    case "live":
      return <LiveDetails game={shown.game} />;
    case "last":
      return (
        <>
          <PlayingNow board={board} />
          <LastGameDetails game={shown.game} />
        </>
      );
    case "none":
      return (
        <>
          <PlayingNow board={board} />
          <p className="text-sm text-muted-foreground">{idleText(presence)}</p>
        </>
      );
  }
}
