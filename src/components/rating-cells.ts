import type { LichessContent } from "@/content/lichess";
import { shownPerfs, type Profile } from "@/lichess/profile";

export type RatingCell = {
  readonly label: string;
  readonly value: string;
};

type StatsCopy = LichessContent["stats"];

export function ratingCells(profile: Profile, copy: StatsCopy): readonly RatingCell[] {
  return shownPerfs.flatMap((perf) => {
    const rating = profile.perfs[perf];
    if (rating === undefined || rating.games === 0) {
      return [];
    }
    return [{ label: copy.perfLabels[perf], value: rating.provisional ? copy.provisional : String(rating.rating) }];
  });
}
