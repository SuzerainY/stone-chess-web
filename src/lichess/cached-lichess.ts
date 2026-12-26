import { cacheLife } from "next/cache";

import type { ProfileResult } from "./profile";
import { profileCacheLife, readLastGame, readProfile, type LichessSnapshot } from "./snapshot";

const serverFetch: typeof fetch = (input, init) => fetch(input, init);

async function getCachedProfile(username: string): Promise<ProfileResult> {
  "use cache";
  const profile = await readProfile(serverFetch, username);
  cacheLife(profileCacheLife(profile));
  return profile;
}

export async function getCachedLichess(username: string): Promise<LichessSnapshot> {
  "use cache";
  cacheLife("minutes");
  const profile = await getCachedProfile(username);
  return { profile, lastGame: await readLastGame(serverFetch, username) };
}
