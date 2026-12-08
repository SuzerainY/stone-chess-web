import { isObject, numberField, objectField, type JsonObject } from "./json";

export type ShownPerf = "blitz" | "rapid";

export const shownPerfs: readonly ShownPerf[] = ["blitz", "rapid"];

export type PerfRating = {
  readonly rating: number;
  readonly games: number;
  readonly provisional: boolean;
};

export type Profile = {
  readonly perfs: Readonly<Partial<Record<ShownPerf, PerfRating>>>;
  readonly gamesPlayed: number;
};

function decodePerf(perfs: JsonObject, key: ShownPerf): PerfRating | undefined {
  const perf = objectField(perfs, key);
  const rating = perf === undefined ? undefined : numberField(perf, "rating");
  const games = perf === undefined ? undefined : numberField(perf, "games");
  if (perf === undefined || rating === undefined || games === undefined) {
    return undefined;
  }
  return { rating, games, provisional: perf["prov"] === true };
}

function decodePerfs(perfs: JsonObject): Profile["perfs"] {
  return Object.fromEntries(
    shownPerfs.flatMap((key) => {
      const perf = decodePerf(perfs, key);
      return perf === undefined ? [] : [[key, perf]];
    }),
  );
}

export function decodeProfile(json: unknown): Profile | undefined {
  const perfs = isObject(json) ? objectField(json, "perfs") : undefined;
  const count = isObject(json) ? objectField(json, "count") : undefined;
  const gamesPlayed = count === undefined ? undefined : numberField(count, "all");
  if (perfs === undefined || gamesPlayed === undefined) {
    return undefined;
  }
  return { perfs: decodePerfs(perfs), gamesPlayed };
}

export type ProfileResult = { readonly ok: true; readonly profile: Profile } | { readonly ok: false };

export const profileUnavailable: ProfileResult = { ok: false };

export function profileResultOf(json: unknown): ProfileResult {
  const profile = decodeProfile(json);
  return profile === undefined ? profileUnavailable : { ok: true, profile };
}
