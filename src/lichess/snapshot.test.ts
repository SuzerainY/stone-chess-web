import { readFileSync } from "node:fs";

import { afterEach, describe, expect, test, vi } from "vitest";

import { lastGamesUrl, userUrl } from "./endpoints";
import { profileCacheLife, profileLife, readLastGame, unavailableProfileLife, readProfile, snapshotUserAgent } from "./snapshot";

const username = "StoneChessGo";
const recorded = (name: string): string => readFileSync(new URL(`./testdata/${name}`, import.meta.url), "utf8");

type Request = { readonly url: string; readonly headers: Readonly<Record<string, string>> };

function lichess(replies: Readonly<Record<string, () => Response>>) {
  const requests: Request[] = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    requests.push({ url, headers: { ...(init?.headers as Record<string, string>) } });
    return replies[url]?.() ?? new Response("{}", { status: 404 });
  };
  return { requests, fetcher };
}

const profileReply = () => new Response(recorded("user.json"));
const replies = {
  [userUrl(username)]: profileReply,
  [lastGamesUrl(username)]: () => new Response(recorded("last-games.ndjson")),
};

afterEach(() => {
  vi.restoreAllMocks();
});

const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => undefined);

describe("readProfile and readLastGame", () => {
  test("send the site's User-Agent, and ask for the profile as JSON and the finished games as NDJSON", async () => {
    const { requests, fetcher } = lichess(replies);
    await readProfile(fetcher, username);
    await readLastGame(fetcher, username);
    expect(requests).toEqual([
      { url: userUrl(username), headers: { Accept: "application/json", "User-Agent": snapshotUserAgent } },
      { url: lastGamesUrl(username), headers: { Accept: "application/x-ndjson", "User-Agent": snapshotUserAgent } },
    ]);
  });

  test("read the profile, and take the bot's newest finished game as the last game", async () => {
    const { fetcher } = lichess(replies);
    expect((await readProfile(fetcher, username)).ok).toBe(true);
    expect((await readLastGame(fetcher, username))?.head.id).toBe("yCeAE9wC");
  });

  test("have no last game when the finished games cannot be read", async () => {
    quiet();
    const { fetcher } = lichess({ [userUrl(username)]: profileReply });
    expect(await readLastGame(fetcher, username)).toBeUndefined();
  });

  test("log the status and URL of a refused request, and read the profile as unavailable", async () => {
    const warn = quiet();
    const tooMany = () => new Response('{"error":"Too many requests"}', { status: 429 });
    const profile = await readProfile(lichess({ [userUrl(username)]: tooMany }).fetcher, username);
    expect(profile.ok).toBe(false);
    expect(warn.mock.calls).toEqual([[`lichess: HTTP 429 from ${userUrl(username)}`]]);
  });

  test("log the URL and error of a request that gets no answer", async () => {
    const warn = quiet();
    const failing = async (): Promise<Response> => Promise.reject(new Error("timed out"));
    expect((await readProfile(failing, username)).ok).toBe(false);
    expect(warn.mock.calls).toEqual([[`lichess: no answer from ${userUrl(username)}: Error: timed out`]]);
  });

  test("log nothing when every request succeeds", async () => {
    const warn = quiet();
    const { fetcher } = lichess(replies);
    await readProfile(fetcher, username);
    await readLastGame(fetcher, username);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("profileCacheLife", () => {
  test("keeps a profile for five minutes, since ratings move slowly", () => {
    expect(profileCacheLife({ ok: true, profile: { perfs: {} } })).toBe(profileLife);
    expect(profileLife.revalidate).toBe(300);
  });

  test("keeps an unavailable profile only as long as the rest of the snapshot, so the next minute tries again", () => {
    expect(profileCacheLife({ ok: false })).toBe(unavailableProfileLife);
    expect(unavailableProfileLife).toEqual({ stale: 300, revalidate: 60, expire: 3600 });
  });
});
