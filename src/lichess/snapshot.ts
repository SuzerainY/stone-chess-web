import { site } from "@/content/site";

import { jsonType, lastGamesUrl, ndjsonType, userUrl } from "./endpoints";
import { userIdOf } from "./game";
import { parseJson } from "./json";
import { decodeLastGame } from "./last-game";
import { profileResultOf, type ProfileResult } from "./profile";
import type { FinishedGame } from "./shown-game";

export type LichessSnapshot = {
  readonly profile: ProfileResult;
  readonly lastGame: FinishedGame | undefined;
};

export const snapshotUserAgent = `${site.url} (+https://github.com/SuzerainY/stone-chess-web)`;

const requestTimeoutMs = 4000;

export type CacheLifetime = { readonly stale: number; readonly revalidate: number; readonly expire: number };

export const profileLife: CacheLifetime = { stale: 300, revalidate: 300, expire: 3600 };
export const unavailableProfileLife: CacheLifetime = { stale: 300, revalidate: 60, expire: 3600 };

export function profileCacheLife(profile: ProfileResult): CacheLifetime {
  return profile.ok ? profileLife : unavailableProfileLife;
}

async function fetchText(fetcher: typeof fetch, url: string, accept: string): Promise<string | undefined> {
  try {
    const response = await fetcher(url, {
      headers: { Accept: accept, "User-Agent": snapshotUserAgent },
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    if (!response.ok) {
      console.warn(`lichess: HTTP ${response.status} from ${url}`);
      return undefined;
    }
    return await response.text();
  } catch (error) {
    console.warn(`lichess: no answer from ${url}: ${String(error)}`);
    return undefined;
  }
}

export async function readProfile(fetcher: typeof fetch, username: string): Promise<ProfileResult> {
  const text = await fetchText(fetcher, userUrl(username), jsonType);
  return profileResultOf(text === undefined ? undefined : parseJson(text));
}

export async function readLastGame(fetcher: typeof fetch, username: string): Promise<FinishedGame | undefined> {
  const text = await fetchText(fetcher, lastGamesUrl(username), ndjsonType);
  const reading = text === undefined ? undefined : decodeLastGame(text, userIdOf(username));
  return reading?.kind === "finished" ? reading.game : undefined;
}
