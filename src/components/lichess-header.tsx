import { PresenceChip } from "@/components/presence-chip";
import { ratingCells } from "@/components/rating-cells";
import { RichText } from "@/components/rich-text";
import { SiteLink } from "@/components/site-link";
import { lichessContent } from "@/content/lichess";
import type { Profile, ProfileResult } from "@/lichess/profile";
import type { Presence } from "@/lichess/watch";

const stats = lichessContent.stats;
const heading = lichessContent.live.heading;

function Ratings({ profile }: { profile: Profile }) {
  const cells = ratingCells(profile, stats);
  if (cells.length === 0) {
    return <p className="text-sm text-muted-foreground">{stats.noRating}</p>;
  }
  return (
    <dl className="flex gap-5">
      {cells.map((cell) => (
        <div key={cell.label} className="flex flex-col">
          <dt className="text-xs text-muted-foreground">{cell.label}</dt>
          <dd className="text-lg leading-tight font-semibold tracking-tight tabular-nums">{cell.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Caption({ result }: { result: ProfileResult }) {
  return (
    <p className="text-xs leading-5 text-muted-foreground">
      {result.ok ? stats.caption : <RichText content={stats.unavailable} />}
    </p>
  );
}

type LichessHeaderProps = {
  readonly profile: ProfileResult;
  readonly presence: Presence | undefined;
};

export function LichessHeader({ profile, presence }: LichessHeaderProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id="lichess-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
          <SiteLink href={heading.href} className="underline underline-offset-4 hover:decoration-2">
            {heading.label}
          </SiteLink>
        </h2>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {profile.ok ? <Ratings profile={profile.profile} /> : null}
          <PresenceChip presence={presence} />
        </div>
      </div>
      <Caption result={profile} />
    </div>
  );
}
