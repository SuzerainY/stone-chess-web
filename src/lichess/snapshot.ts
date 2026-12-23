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

async function fetchText(fetcher: typeof fetch, url: string, accept: string): Promise<string | undefined> {
  try {
    const response = await fetcher(url, {
      headers: { Accept: accept, "User-Agent": snapshotUserAgent },
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    return response.ok ? await response.text() : undefined;
  } catch {
    return undefined;
  }
}

async function readProfile(fetcher: typeof fetch, username: string): Promise<ProfileResult> {
  const text = await fetchText(fetcher, userUrl(username), jsonType);
  return profileResultOf(text === undefined ? undefined : parseJson(text));
}

async function readLastGame(fetcher: typeof fetch, username: string): Promise<FinishedGame | undefined> {
  const text = await fetchText(fetcher, lastGamesUrl(username), ndjsonType);
  const reading = text === undefined ? undefined : decodeLastGame(text, userIdOf(username));
  return reading?.kind === "finished" ? reading.game : undefined;
}

export async function readSnapshot(username: string, fetcher: typeof fetch): Promise<LichessSnapshot> {
  const profile = await readProfile(fetcher, username);
  return { profile, lastGame: await readLastGame(fetcher, username) };
}
