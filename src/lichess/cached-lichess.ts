import { cacheLife } from "next/cache";

import { site } from "@/content/site";

import { decodeCurrentGame } from "./current-game";
import { currentGameUrl, userUrl } from "./endpoints";
import { userIdOf } from "./game";
import { profileResultOf, type ProfileResult } from "./profile";
import type { FinishedGame } from "./shown-game";

export type LichessSnapshot = {
  readonly profile: ProfileResult;
  readonly lastGame: FinishedGame | undefined;
};

const requestTimeoutMs = 4000;
const userAgent = `${site.url} (+https://github.com/SuzerainY/stone-chess-web)`;

async function fetchJson(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": userAgent },
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    return response.ok ? await response.json() : undefined;
  } catch {
    return undefined;
  }
}

export async function getCachedLichess(username: string): Promise<LichessSnapshot> {
  "use cache";
  cacheLife("minutes");
  const profile = profileResultOf(await fetchJson(userUrl(username)));
  const current = decodeCurrentGame(await fetchJson(currentGameUrl(username)), userIdOf(username));
  return { profile, lastGame: current?.kind === "finished" ? current.game : undefined };
}
