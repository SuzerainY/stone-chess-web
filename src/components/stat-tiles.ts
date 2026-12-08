import type { LichessContent } from "@/content/lichess";
import { shownPerfs, type PerfRating, type Profile, type ShownPerf } from "@/lichess/profile";

export type StatTile = {
  readonly label: string;
  readonly value: string;
  readonly detail: string | undefined;
};

type StatsCopy = LichessContent["stats"];

const countFormat = new Intl.NumberFormat("en-US");

function ratingTile(perf: ShownPerf, rating: PerfRating, copy: StatsCopy): StatTile {
  return {
    label: copy.perfLabels[perf],
    value: rating.provisional ? copy.provisional : String(rating.rating),
    detail: copy.ratedGames(rating.games, countFormat.format(rating.games)),
  };
}

function ratingTiles(profile: Profile, copy: StatsCopy): readonly StatTile[] {
  return shownPerfs.flatMap((perf) => {
    const rating = profile.perfs[perf];
    return rating === undefined || rating.games === 0 ? [] : [ratingTile(perf, rating, copy)];
  });
}

const noRatingTile = (copy: StatsCopy): StatTile => ({
  label: copy.noRatingLabel,
  value: copy.noRatingValue,
  detail: undefined,
});

export function statTiles(profile: Profile, copy: StatsCopy): readonly StatTile[] {
  const ratings = ratingTiles(profile, copy);
  return [
    ...(ratings.length > 0 ? ratings : [noRatingTile(copy)]),
    { label: copy.gamesLabel, value: countFormat.format(profile.gamesPlayed), detail: undefined },
  ];
}
