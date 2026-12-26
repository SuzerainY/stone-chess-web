import { isObject, numberField, objectField, type JsonObject } from "./json";

export type ShownPerf = "blitz" | "rapid";

export const shownPerfs: readonly ShownPerf[] = ["blitz", "rapid"];

export type PerfRating = {
  readonly rating: number;
  readonly provisional: boolean;
};

export type Profile = {
  readonly perfs: Readonly<Partial<Record<ShownPerf, PerfRating>>>;
};

function decodePerf(perfs: JsonObject, key: ShownPerf): PerfRating | undefined {
  const perf = objectField(perfs, key);
  const rating = perf === undefined ? undefined : numberField(perf, "rating");
  const games = perf === undefined ? undefined : numberField(perf, "games");
  if (perf === undefined || rating === undefined || games === undefined || games === 0) {
    return undefined;
  }
  return { rating, provisional: perf["prov"] === true };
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
  return perfs === undefined ? undefined : { perfs: decodePerfs(perfs) };
}

export type ProfileResult = { readonly ok: true; readonly profile: Profile } | { readonly ok: false };

export const profileUnavailable: ProfileResult = { ok: false };

export function profileWith(result: ProfileResult, perf: ShownPerf, rating: PerfRating): ProfileResult {
  const perfs = result.ok ? result.profile.perfs : {};
  return { ok: true, profile: { perfs: { ...perfs, [perf]: rating } } };
}

export function lacksAPerf(result: ProfileResult): boolean {
  return !result.ok || shownPerfs.some((perf) => result.profile.perfs[perf] === undefined);
}

export function profileResultOf(json: unknown): ProfileResult {
  const profile = decodeProfile(json);
  return profile === undefined ? profileUnavailable : { ok: true, profile };
}
