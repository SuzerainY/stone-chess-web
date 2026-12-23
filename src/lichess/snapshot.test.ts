import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { lastGamesUrl, userUrl } from "./endpoints";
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

const profileReply = () => new Response(recorded("user.json"));
const replies = {
  [userUrl(username)]: profileReply,
  [lastGamesUrl(username)]: () => new Response(recorded("last-games.ndjson")),
};

describe("readSnapshot", () => {
  test("sends the site's User-Agent on every request, and asks for the finished games as NDJSON", async () => {
    const { requests, fetcher } = lichess(replies);
    await readSnapshot(username, fetcher);
    expect(requests).toEqual([
      { url: userUrl(username), headers: { Accept: "application/json", "User-Agent": snapshotUserAgent } },
      { url: lastGamesUrl(username), headers: { Accept: "application/x-ndjson", "User-Agent": snapshotUserAgent } },
    ]);
  });

  test("takes the bot's newest finished game as the last game", async () => {
    const snapshot = await readSnapshot(username, lichess(replies).fetcher);
    expect(snapshot.lastGame?.head.id).toBe("yCeAE9wC");
    expect(snapshot.profile.ok).toBe(true);
  });

  test("has no last game when the finished games cannot be read", async () => {
    const snapshot = await readSnapshot(username, lichess({ [userUrl(username)]: profileReply }).fetcher);
    expect(snapshot.lastGame).toBeUndefined();
  });
});
