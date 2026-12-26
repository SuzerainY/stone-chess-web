import { site } from "@/content/site";

import { lastGamesUrl, ndjsonType } from "./endpoints";
import { userIdOf } from "./game";
import { ratingsFromGames } from "./game-rating";
import { exportedGames, lastGameOf } from "./last-game";
import { profileUnavailable, type ProfileResult } from "./profile";
import type { FinishedGame } from "./shown-game";

export type LichessSnapshot = {
  readonly profile: ProfileResult;
  readonly lastGame: FinishedGame | undefined;
};

export const snapshotUserAgent = `${site.url} (+https://github.com/SuzerainY/stone-chess-web)`;

const requestTimeoutMs = 4000;

const unreadSnapshot: LichessSnapshot = { profile: profileUnavailable, lastGame: undefined };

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

export function snapshotOf(text: string | undefined, botId: string): LichessSnapshot {
  const games = text === undefined ? undefined : exportedGames(text);
  if (games === undefined) {
    return unreadSnapshot;
  }
  const reading = lastGameOf(games, botId);
  return {
    profile: ratingsFromGames(games, botId),
    lastGame: reading.kind === "finished" ? reading.game : undefined,
  };
}

export async function readSnapshot(fetcher: typeof fetch, username: string): Promise<LichessSnapshot> {
  return snapshotOf(await fetchText(fetcher, lastGamesUrl(username), ndjsonType), userIdOf(username));
}
