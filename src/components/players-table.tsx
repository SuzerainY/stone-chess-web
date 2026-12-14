import { formatClock, visualRating } from "@/components/live-text";
import { lichessContent } from "@/content/lichess";
import { opposite, type Color, type Player } from "@/lichess/game";
import { materialLead } from "@/lichess/material";
import type { LiveGame } from "@/lichess/shown-game";

const copy = lichessContent.live;

const squareClass: Readonly<Record<Color, string>> = {
  white: "bg-white",
  black: "bg-neutral-900",
};

const numberCell = "py-1.5 text-right tabular-nums";

function ColorSquare({ color }: { color: Color }) {
  return (
    <>
      <span aria-hidden className={`size-3 shrink-0 rounded-[2px] border border-foreground/50 ${squareClass[color]}`} />
      <span className="sr-only">{copy.colors[color]}</span>
    </>
  );
}

function BotRating({ player }: { player: Player }) {
  if (!player.provisional) {
    return visualRating(player);
  }
  return (
    <>
      <span aria-hidden>–</span>
      <span className="sr-only">{copy.provisionalRating}</span>
    </>
  );
}

type PlayerRowProps = {
  readonly game: LiveGame;
  readonly color: Color;
  readonly isBot: boolean;
};

function PlayerRow({ game, color, isBot }: PlayerRowProps) {
  const player = game.head.players[color];
  const lead = materialLead(game.position.fen);
  const clock = game.position.clocks?.[color];
  return (
    <tr className="border-t">
      <th scope="row" className="py-1.5 pr-2 text-left font-medium">
        <span className="flex min-w-0 items-center gap-2">
          <ColorSquare color={color} />
          {isBot || player.title === undefined ? null : (
            <span className="rounded-sm bg-muted px-1 font-mono text-[0.7rem] font-semibold">{player.title}</span>
          )}
          <span className="truncate" title={player.name}>
            {player.name}
          </span>
        </span>
      </th>
      <td className={`${numberCell} text-muted-foreground`}>{isBot ? <BotRating player={player} /> : visualRating(player)}</td>
      <td className={`${numberCell} text-muted-foreground`}>{lead?.color === color ? `+${lead.points}` : null}</td>
      <td className={`${numberCell} font-mono`}>{clock === undefined ? null : formatClock(clock)}</td>
    </tr>
  );
}

const columnClass = "pb-1 text-right font-normal";

export function PlayersTable({ game }: { game: LiveGame }) {
  const { botColor } = game.head;
  return (
    <table className="w-full table-fixed text-sm">
      <caption className="sr-only">{copy.playersCaption}</caption>
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="pb-1 text-left font-normal">
            {copy.columns.player}
          </th>
          <th scope="col" className={`w-12 sm:w-15 ${columnClass}`}>
            {copy.columns.rating}
          </th>
          <th scope="col" className={`w-16 sm:w-17 ${columnClass}`}>
            {copy.columns.material}
          </th>
          <th scope="col" className={`w-12 sm:w-15 ${columnClass}`}>
            {copy.columns.clock}
          </th>
        </tr>
      </thead>
      <tbody>
        <PlayerRow game={game} color={opposite[botColor]} isBot={false} />
        <PlayerRow game={game} color={botColor} isBot />
      </tbody>
    </table>
  );
}
