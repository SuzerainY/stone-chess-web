import { RichText } from "@/components/rich-text";
import { statTiles, type StatTile } from "@/components/stat-tiles";
import { lichessContent } from "@/content/lichess";
import type { ProfileResult } from "@/lichess/profile";

const tileClass = "flex w-40 flex-col items-center rounded-xl border bg-muted/40 px-3 py-4";

function Tile({ tile }: { tile: StatTile }) {
  return (
    <div className={tileClass}>
      <dt className="text-xs text-muted-foreground">{tile.label}</dt>
      <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums">{tile.value}</dd>
      {tile.detail === undefined ? null : <dd className="mt-0.5 text-xs text-muted-foreground">{tile.detail}</dd>}
    </div>
  );
}

export function LichessStats({ result }: { result: ProfileResult }) {
  if (!result.ok) {
    return (
      <p className="text-sm text-muted-foreground">
        <RichText content={lichessContent.stats.unavailable} />
      </p>
    );
  }
  return (
    <dl className="flex flex-wrap justify-center gap-3">
      {statTiles(result.profile, lichessContent.stats).map((tile) => (
        <Tile key={tile.label} tile={tile} />
      ))}
    </dl>
  );
}

export function LichessStatsSkeleton() {
  return (
    <div aria-hidden className="flex flex-wrap justify-center gap-3">
      {[0, 1].map((index) => (
        <div key={index} className={`${tileClass} h-[5.75rem] motion-safe:animate-pulse`} />
      ))}
    </div>
  );
}
