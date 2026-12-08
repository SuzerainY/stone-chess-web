import { cacheLife } from "next/cache";

import { site } from "@/content/site";

import { userUrl } from "./endpoints";
import { profileResultOf, profileUnavailable, type ProfileResult } from "./profile";

const requestTimeoutMs = 4000;
const userAgent = `${site.url} (+https://github.com/SuzerainY/stone-chess-web)`;

async function fetchProfile(username: string): Promise<ProfileResult> {
  try {
    const response = await fetch(userUrl(username), {
      headers: { Accept: "application/json", "User-Agent": userAgent },
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    return response.ok ? profileResultOf(await response.json()) : profileUnavailable;
  } catch {
    return profileUnavailable;
  }
}

export async function getCachedProfile(username: string): Promise<ProfileResult> {
  "use cache";
  const result = await fetchProfile(username);
  if (result.ok) {
    cacheLife("minutes");
  } else {
    cacheLife("seconds");
  }
  return result;
}
