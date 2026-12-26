import { readFileSync } from "node:fs";

import { afterEach, describe, expect, test, vi } from "vitest";

import { lastGamesUrl } from "./endpoints";
import { readSnapshot, snapshotUserAgent } from "./snapshot";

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

const replies = { [lastGamesUrl(username)]: () => new Response(recorded("last-games.ndjson")) };

afterEach(() => {
  vi.restoreAllMocks();
});

const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => undefined);

describe("readSnapshot", () => {
  test("makes one request, for the finished games as NDJSON with the site's User-Agent, and none to the profile", async () => {
    const { requests, fetcher } = lichess(replies);
    await readSnapshot(fetcher, username);
    expect(requests).toEqual([
      { url: lastGamesUrl(username), headers: { Accept: "application/x-ndjson", "User-Agent": snapshotUserAgent } },
    ]);
  });

  test("takes the bot's newest finished game as the last game, and its ratings from the same games", async () => {
    const snapshot = await readSnapshot(lichess(replies).fetcher, username);
    expect(snapshot.lastGame?.head.id).toBe("yCeAE9wC");
    expect(snapshot.profile).toEqual({
      ok: true,
      profile: { perfs: { blitz: { rating: 2180, provisional: false }, rapid: { rating: 2323, provisional: false } } },
    });
  });

  test("has neither a last game nor ratings when the finished games cannot be read", async () => {
    quiet();
    const snapshot = await readSnapshot(lichess({}).fetcher, username);
    expect(snapshot).toEqual({ profile: { ok: false }, lastGame: undefined });
  });

  test("has neither when the export does not parse", async () => {
    const snapshot = await readSnapshot(lichess({ [lastGamesUrl(username)]: () => new Response("{oops") }).fetcher, username);
    expect(snapshot).toEqual({ profile: { ok: false }, lastGame: undefined });
  });

  test("logs the status and URL of a refused request", async () => {
    const warn = quiet();
    const tooMany = () => new Response('{"error":"Too many requests"}', { status: 429 });
    await readSnapshot(lichess({ [lastGamesUrl(username)]: tooMany }).fetcher, username);
    expect(warn.mock.calls).toEqual([[`lichess: HTTP 429 from ${lastGamesUrl(username)}`]]);
  });

  test("logs the URL and error of a request that gets no answer", async () => {
    const warn = quiet();
    const failing = async (): Promise<Response> => Promise.reject(new Error("timed out"));
    await readSnapshot(failing, username);
    expect(warn.mock.calls).toEqual([[`lichess: no answer from ${lastGamesUrl(username)}: Error: timed out`]]);
  });

  test("logs nothing when the request succeeds", async () => {
    const warn = quiet();
    await readSnapshot(lichess(replies).fetcher, username);
    expect(warn).not.toHaveBeenCalled();
  });
});
