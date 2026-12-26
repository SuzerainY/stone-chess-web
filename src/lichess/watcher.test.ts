import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { decodeCurrentGame } from "./current-game";
import { ratingsFromGames } from "./game-rating";
import type { JsonObject } from "./json";
import { profileUnavailable, type ProfileResult } from "./profile";
import type { FinishedGame } from "./shown-game";
import { boardPly, watchStateFrom, type WatchState } from "./watch";
import {
  createWatcher,
  failureWaitMs,
  firstReconnectMs,
  pollIntervalMs,
  reconnectDelayMs,
  type Watcher,
} from "./watcher";

const username = "StoneChessGo";
const finishedId = "OX0b37XU";
const liveId = "M2DMbQxu";
const exportedId = "EHE63YnZ";
const newestFinishedId = "yCeAE9wC";
const newId = "NEWgame1";

const encoder = new TextEncoder();
const fixture = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(`./testdata/${name}`, import.meta.url)));
const text = (name: string): string => readFileSync(new URL(`./testdata/${name}`, import.meta.url), "utf8");
const finishedGame = fixture("finished-game.ndjson");
const liveGame = fixture("live-game.ndjson");
const userJson = text("user.json");
const exportedGame = text("current-game-finished.json");
const lastGames = text("last-games.ndjson");
const shownProfile = ratingsFromGames(
  lastGames
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as JsonObject),
  "stonechessgo",
);

function serverLastGame(): FinishedGame {
  const reading = decodeCurrentGame(JSON.parse(exportedGame), "stonechessgo");
  if (reading?.kind !== "finished") {
    throw new Error("the recorded current game is not a finished game");
  }
  return reading.game;
}

type Body = { readonly chunks: readonly Uint8Array[]; readonly open: boolean; readonly chunkDelayMs?: number };
type Reply = Response | Body | Error;
type Handler = (url: string) => Reply;

const abortError = () => new DOMException("aborted", "AbortError");

function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    if (ms === 0) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(abortError());
    });
  });
}

function streamOf({ chunks, open, chunkDelayMs = 0 }: Body, signal: AbortSignal | undefined, onEnd: () => void): Response {
  let next = 0;
  let ended = false;
  const end = () => {
    if (!ended) {
      ended = true;
      onEnd();
    }
  };
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const chunk = chunks[next];
        next += 1;
        if (chunk !== undefined) {
          await wait(next === 1 ? 0 : chunkDelayMs, signal);
          controller.enqueue(chunk);
          return;
        }
        if (open) {
          await wait(Number.MAX_SAFE_INTEGER, signal);
        }
        controller.close();
        end();
      } catch (error) {
        controller.error(error);
        end();
      }
    },
    cancel: end,
  });
  return new Response(body);
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status });
}

function statusReply(playing?: { readonly id: string; readonly variant?: string }): Response {
  return json([{ id: "stonechessgo", name: username, online: true, ...(playing ? { playing: { clock: "10+5", ...playing } } : {}) }]);
}

type Harness = {
  readonly watcher: Watcher;
  readonly calls: { readonly url: string; readonly at: number; readonly signal: AbortSignal | undefined }[];
  readonly states: WatchState[];
  readonly profiles: ProfileResult[];
  readonly last: () => WatchState;
  readonly callsTo: (path: string) => number[];
  readonly maxInFlight: () => number;
};

type HarnessOptions = {
  readonly latencyMs?: (call: number) => number;
  readonly lastGame?: FinishedGame;
  readonly serverProfile?: ProfileResult;
};

function harness(handler: Handler, { latencyMs = () => 0, lastGame, serverProfile = shownProfile }: HarnessOptions = {}): Harness {
  const calls: Harness["calls"] = [];
  const states: WatchState[] = [];
  const profiles: ProfileResult[] = [];
  const start = Date.now();
  let inFlight = 0;
  let maxInFlight = 0;
  const ended = () => {
    inFlight -= 1;
  };
  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    const signal = init?.signal ?? undefined;
    calls.push({ url, at: Date.now() - start, signal });
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    try {
      await wait(latencyMs(calls.length), signal);
    } catch (error) {
      ended();
      throw error;
    }
    const reply = handler(url);
    if (reply instanceof Error || reply instanceof Response) {
      ended();
      return reply instanceof Error ? Promise.reject(reply) : reply;
    }
    return streamOf(reply, signal, ended);
  };
  const initialState = watchStateFrom(lastGame);
  const watcher = createWatcher({
    username,
    fetch: fakeFetch,
    random: () => 0.5,
    initialState,
    onChange: (state) => states.push(state),
    onProfile: (result) => profiles.push(result),
    serverProfile,
  });
  return {
    watcher,
    calls,
    states,
    profiles,
    last: () => states.at(-1) ?? initialState,
    callsTo: (path) => calls.filter((call) => call.url.includes(path)).map((call) => call.at),
    maxInFlight: () => maxInFlight,
  };
}

type Routes = {
  readonly status: () => Reply;
  readonly stream?: () => Reply;
  readonly currentGame?: () => Reply;
  readonly lastGames?: () => Reply;
  readonly user?: () => Reply;
};

function route(routes: Routes) {
  return (url: string): Reply => {
    if (url.includes("/api/stream/game/")) {
      return routes.stream?.() ?? json({}, 404);
    }
    if (url.includes("/api/games/user/")) {
      return routes.lastGames?.() ?? new Response(lastGames);
    }
    if (url.includes("/current-game")) {
      return routes.currentGame?.() ?? new Response(exportedGame);
    }
    if (url.includes("/api/user/")) {
      return routes.user?.() ?? new Response(userJson);
    }
    return routes.status();
  };
}

const unidentified = (): Response => json([{ id: "stonechessgo", name: username, online: true, playing: true }]);
const ongoing = (id = liveId, opening?: { readonly name: string; readonly ply: number }): Response =>
  json({ id, variant: "standard", status: "started", clock: { initial: 600, increment: 5 }, opening });
const endedExport = (id: string): Response => json({ id, variant: "standard", status: "mate" });

const statusPath = "/api/users/status";
const currentGamePath = "/current-game";
const lastGamesPath = "/api/games/user/";
const streamPath = "/api/stream/game/";

const closed = (bytes: Uint8Array): Body => ({ chunks: [bytes], open: false });
const open = (bytes: Uint8Array): Body => ({ chunks: [bytes], open: true });
const settle = () => vi.advanceTimersByTimeAsync(0);

function urlKinds(h: Harness): string[] {
  const kinds: readonly (readonly [string, string])[] = [
    [statusPath, "status"],
    [currentGamePath, "current"],
    [lastGamesPath, "last"],
    [streamPath, "stream"],
  ];
  return h.calls.map((call) => kinds.find(([path]) => call.url.includes(path))?.[1] ?? "user");
}

let active: Watcher | undefined;

function begin(handler: Handler, options?: HarnessOptions): Harness {
  const h = harness(handler, options);
  active = h.watcher;
  h.watcher.setVisible(true);
  return h;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  active?.stop();
  active = undefined;
  vi.useRealTimers();
});

describe("polling", () => {
  test("polls at once when the tab becomes visible, then every 10 s", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await settle();
    expect(h.last().presence).toBe("online");
    await vi.advanceTimersByTimeAsync(pollIntervalMs * 2);
    expect(h.callsTo(statusPath)).toEqual([0, pollIntervalMs, pollIntervalMs * 2]);
  });

  test("checks the last game once after the first status, and again when the tab is shown again", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await vi.advanceTimersByTimeAsync(pollIntervalMs * 2);
    expect(urlKinds(h)).toEqual(["status", "last", "status", "status"]);
    h.watcher.setVisible(false);
    h.watcher.setVisible(true);
    await settle();
    expect(urlKinds(h).slice(4)).toEqual(["status", "last"]);
  });

  test("replaces the server's last game with the bot's newest finished game", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await settle();
    expect(h.last().lastGame?.head.id).toBe(newestFinishedId);
  });

  test("reads the last game from the bot's finished games, never from an aborted current game", async () => {
    const aborted = () => json({ ...JSON.parse(exportedGame), status: "aborted", winner: undefined });
    const h = begin(route({ status: () => statusReply(), currentGame: aborted }));
    await settle();
    expect(urlKinds(h)).toEqual(["status", "last"]);
    expect(h.last().lastGame?.head.id).toBe(newestFinishedId);
  });

  test("keeps the server's last game when none of the bot's finished games can be shown", async () => {
    const unusable = lastGames
      .trim()
      .split("\n")
      .map((line) => JSON.stringify({ ...JSON.parse(line), status: "noStart" }))
      .join("\n");
    const server = serverLastGame();
    const h = begin(route({ status: () => statusReply(), lastGames: () => new Response(unusable) }), {
      lastGame: server,
    });
    await settle();
    expect(urlKinds(h)).toEqual(["status", "last"]);
    expect(h.last().lastGame).toEqual(server);
  });

  test("stops polling while the tab is hidden", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await settle();
    h.watcher.setVisible(false);
    await vi.advanceTimersByTimeAsync(failureWaitMs * 3);
    expect(h.callsTo(statusPath)).toEqual([0]);
  });

  test("polls at once when the tab becomes visible again", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await settle();
    h.watcher.setVisible(false);
    await vi.advanceTimersByTimeAsync(3_000);
    h.watcher.setVisible(true);
    await settle();
    expect(h.callsTo(statusPath)).toEqual([0, 3_000]);
  });

  test("ignores a visible signal while the tab is already visible", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(), stream: () => open(liveGame) }));
    await settle();
    h.watcher.setVisible(true);
    await settle();
    expect(h.calls.map((call) => call.signal?.aborted ?? false)).toEqual([false, false, false]);
    expect(h.callsTo(statusPath)).toEqual([0]);
  });

  test("keeps the full minute after a 429 when the tab is hidden and shown again", async () => {
    const h = begin(route({ status: () => json({ error: "Too many requests" }, 429) }));
    await vi.advanceTimersByTimeAsync(3_000);
    h.watcher.setVisible(false);
    await vi.advanceTimersByTimeAsync(2_000);
    h.watcher.setVisible(true);
    await vi.advanceTimersByTimeAsync(failureWaitMs - 5_001);
    expect(h.callsTo(statusPath)).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(statusPath)).toEqual([0, failureWaitMs]);
  });

  test.each([
    ["a 429", () => json({ error: "Too many requests" }, 429)],
    ["a request that fails without a response", () => new TypeError("Failed to fetch")],
    ["a response it cannot decode", () => json({ unexpected: true })],
  ])("waits a full minute after %s", async (_, reply) => {
    const h = begin(route({ status: reply }));
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.callsTo(statusPath)).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(statusPath)).toEqual([0, failureWaitMs]);
  });

  test("shows the presence when the last-game check fails, then waits a full minute and checks again", async () => {
    const h = begin(route({ status: () => statusReply(), lastGames: () => json({ error: "Too many requests" }, 429) }));
    await settle();
    expect(h.last().presence).toBe("online");
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(lastGamesPath)).toEqual([0, failureWaitMs]);
  });
});

describe("a profile the server could not read", () => {
  const missing = { serverProfile: profileUnavailable };
  const userCalls = (h: Harness) => urlKinds(h).filter((kind) => kind === "user").length;

  test("reads the profile from the browser first, shows it, and then polls at once", async () => {
    const h = begin(route({ status: () => statusReply() }), missing);
    await settle();
    expect(urlKinds(h)).toEqual(["user", "status", "last"]);
    expect(h.profiles).toMatchObject([{ ok: true, profile: { perfs: { rapid: { rating: 2373 } } } }]);
    expect(h.callsTo(statusPath)).toEqual([0]);
  });

  test("reads the profile from the browser when the server's ratings lack a speed", async () => {
    const blitzOnly = { serverProfile: { ok: true, profile: { perfs: { blitz: { rating: 2180, provisional: false } } } } } as const;
    const h = begin(route({ status: () => statusReply() }), blitzOnly);
    await settle();
    expect(urlKinds(h)).toEqual(["user", "status", "last"]);
    expect(h.profiles).toMatchObject([{ ok: true, profile: { perfs: { rapid: { rating: 2373 } } } }]);
  });

  test("never reads the profile at the start when the server's ratings have every speed", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(userCalls(h)).toBe(0);
    expect(h.profiles).toEqual([]);
  });

  test("reads it once a visit, not again when the tab is shown again", async () => {
    const h = begin(route({ status: () => statusReply() }), missing);
    await settle();
    h.watcher.setVisible(false);
    h.watcher.setVisible(true);
    await settle();
    expect(userCalls(h)).toBe(1);
  });

  test("keeps the unavailable text when the browser's read fails too, and waits a full minute before polling", async () => {
    const h = begin(
      route({ status: () => statusReply(), user: () => json({ error: "Too many requests" }, 429) }),
      missing,
    );
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.callsTo(statusPath)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(statusPath)).toEqual([failureWaitMs]);
    expect(h.profiles).toEqual([]);
    h.watcher.setVisible(false);
    h.watcher.setVisible(true);
    await settle();
    expect(userCalls(h)).toBe(1);
  });

  test("reads it again on the next show when the tab was hidden before the read finished", async () => {
    const h = begin(route({ status: () => statusReply() }), { ...missing, latencyMs: (call) => (call === 1 ? 1_000 : 0) });
    await vi.advanceTimersByTimeAsync(500);
    h.watcher.setVisible(false);
    await settle();
    h.watcher.setVisible(true);
    await settle();
    expect(urlKinds(h).slice(0, 3)).toEqual(["user", "user", "status"]);
    expect(h.profiles).toMatchObject([{ ok: true }]);
  });
});

describe("a status that does not name the game", () => {
  test("looks up the current game and streams it", async () => {
    const h = begin(route({ status: unidentified, currentGame: () => ongoing(), stream: () => open(liveGame) }));
    await settle();
    expect(urlKinds(h)).toEqual(["status", "current", "stream"]);
    expect(h.calls.at(-1)?.url).toBe(`https://lichess.org/api/stream/game/${liveId}`);
    expect(h.last()).toMatchObject({ presence: "playing", board: { kind: "live" } });
  });

  test("reads the bot as online when its current game has ended", async () => {
    const h = begin(route({ status: unidentified, currentGame: () => endedExport(liveId) }));
    await settle();
    expect(h.last()).toMatchObject({ presence: "online", board: { kind: "idle" } });
    expect(urlKinds(h)).toEqual(["status", "current"]);
  });

  test("waits a full minute when the current-game lookup fails", async () => {
    const h = begin(route({ status: unidentified, currentGame: () => json({ error: "Too many requests" }, 429) }));
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.callsTo(statusPath)).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(statusPath)).toEqual([0, failureWaitMs]);
    expect(h.callsTo(currentGamePath)).toEqual([0, failureWaitMs]);
  });
});

describe("streaming a game", () => {
  const french = { name: "French Defense", ply: 2 };

  test("looks up the game's opening once, then streams it", async () => {
    const h = begin(
      route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(liveId, french), stream: () => open(liveGame) }),
    );
    await settle();
    expect(urlKinds(h)).toEqual(["status", "current", "stream"]);
    expect(h.last().board).toMatchObject({ kind: "live", game: { opening: french } });
  });

  test("streams the game even when the opening lookup fails, a full minute later", async () => {
    const h = begin(
      route({
        status: () => statusReply({ id: liveId }),
        currentGame: () => json({ error: "Too many requests" }, 429),
        stream: () => open(liveGame),
      }),
    );
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.callsTo(streamPath)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(streamPath)).toEqual([failureWaitMs]);
    expect(h.last().board).toMatchObject({ kind: "live", game: { opening: undefined } });
  });

  test("makes the streamed game's final position and result the last game", async () => {
    const h = begin(
      route({
        status: () => statusReply({ id: finishedId }),
        currentGame: () => endedExport(finishedId),
        stream: () => closed(finishedGame),
      }),
    );
    await settle();
    expect(h.last()).toMatchObject({
      board: { kind: "idle" },
      lastGame: { head: { id: finishedId }, status: "mate", winner: "black", timeControl: "10+5", position: { ply: 82 } },
    });
  });

  test("takes the finished game from Lichess's export once the stream ends", async () => {
    let gameOn = true;
    const h = begin(
      route({
        status: () => statusReply({ id: finishedId }),
        currentGame: () => (gameOn ? ongoing(finishedId) : new Response(exportedGame)),
        stream: () => {
          gameOn = false;
          return closed(finishedGame);
        },
      }),
    );
    await settle();
    expect(urlKinds(h)).toEqual(["status", "current", "stream", "current"]);
    expect(h.last().lastGame).toMatchObject({ head: { id: exportedId }, opening: { name: "French Defense: Knight Variation" } });
  });

  test("does not poll while a stream is open", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(), stream: () => open(liveGame) }));
    await vi.advanceTimersByTimeAsync(pollIntervalMs * 5);
    expect(h.callsTo(statusPath)).toEqual([0]);
    expect(h.last().board.kind).toBe("live");
  });

  const finalExport = () => new Response(exportedGame.replaceAll(exportedId, finishedId));

  test("updates the rating from the finished game's export, with no profile request, then polls 10 s later", async () => {
    let playing = true;
    const h = begin(
      route({
        status: () => statusReply(playing ? { id: finishedId } : undefined),
        currentGame: finalExport,
        stream: () => closed(finishedGame),
      }),
    );
    await settle();
    playing = false;
    expect(h.profiles).toEqual([
      { ok: true, profile: { perfs: { blitz: { rating: 1887 - 4, provisional: false }, rapid: { rating: 2323, provisional: false } } } },
    ]);
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.callsTo(statusPath)).toEqual([0, pollIntervalMs]);
    expect(urlKinds(h).filter((kind) => kind === "user")).toEqual([]);
  });

  test("adds a finished game's rating to the ratings the browser read for a visit", async () => {
    let playing = true;
    const h = begin(
      route({
        status: () => statusReply(playing ? { id: finishedId } : undefined),
        currentGame: finalExport,
        stream: () => closed(finishedGame),
      }),
      { serverProfile: profileUnavailable },
    );
    await settle();
    playing = false;
    expect(h.profiles.at(-1)).toEqual({
      ok: true,
      profile: { perfs: { rapid: { rating: 2373, provisional: true }, blitz: { rating: 1883, provisional: false } } },
    });
  });

  test("keeps the ratings after a casual game", async () => {
    const casual = (text: string) => text.replaceAll('"rated":true', '"rated":false');
    const h = begin(
      route({
        status: () => statusReply({ id: finishedId }),
        currentGame: () => new Response(casual(exportedGame.replaceAll(exportedId, finishedId))),
        stream: () => closed(encoder.encode(casual(new TextDecoder().decode(finishedGame)))),
      }),
    );
    await vi.advanceTimersByTimeAsync(failureWaitMs);
    expect(h.profiles).toEqual([]);
    expect(urlKinds(h).filter((kind) => kind === "user")).toEqual([]);
  });

  test("keeps the ratings when the finished game's export cannot be read", async () => {
    const h = begin(
      route({
        status: () => statusReply({ id: finishedId }),
        currentGame: () => json({ error: "Too many requests" }, 429),
        stream: () => closed(finishedGame),
      }),
    );
    await settle();
    expect(h.profiles).toEqual([]);
  });

  test("connects to the next game the poll finds", async () => {
    let gameId = finishedId;
    const h = begin(
      route({
        status: () => statusReply({ id: gameId }),
        currentGame: () => endedExport(finishedId),
        stream: () => closed(finishedGame),
      }),
    );
    await settle();
    gameId = newId;
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.last().board).toMatchObject({ kind: "connecting", gameId: newId });
  });

  test("only links to a game in another variant, without a lookup or a stream", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId, variant: "chess960" }) }));
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.last().board).toEqual({ kind: "elsewhere", gameId: liveId });
    expect(urlKinds(h)).toEqual(["status", "status"]);
  });
});

describe("one request at a time", () => {
  const latencies = [300, 6_500, 1_200, 9_000, 4_000];
  const minuteMs = 60_000;

  test.each([0, 1, 2, 3, 4])(
    "never has two requests in flight across a visit with games, failures and a hidden tab (latencies from %i)",
    async (offset) => {
    let minute = 0;
    const statusAt = () => {
      const phase = minute % 4;
      return phase === 1 ? statusReply({ id: finishedId }) : statusReply();
    };
    const h = begin(
      route({
        status: statusAt,
        currentGame: () => (minute % 3 === 2 ? json({ error: "Too many requests" }, 429) : endedExport(finishedId)),
        stream: () => ({ chunks: [finishedGame.slice(0, 900), finishedGame.slice(900)], open: false, chunkDelayMs: 4_000 }),
        user: () => (minute % 2 === 0 ? json({ error: "Too many requests" }, 429) : new Response(userJson)),
      }),
      { latencyMs: (call) => latencies[(call + offset) % latencies.length] ?? 0, serverProfile: profileUnavailable },
    );
    for (; minute < 12; minute += 1) {
      const hideAfterMs = 4_000 + minute * 4_300;
      await vi.advanceTimersByTimeAsync(hideAfterMs);
      h.watcher.setVisible(minute % 3 === 2);
      await vi.advanceTimersByTimeAsync(minuteMs - hideAfterMs);
      h.watcher.setVisible(true);
    }
    expect(urlKinds(h)).toEqual(expect.arrayContaining(["status", "current", "stream", "user"]));
    expect(h.maxInFlight()).toBe(1);
    },
  );
});

describe("stream failures", () => {
  test("aborts the stream when the tab is hidden, and reconnects when the poll finds the game again", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(), stream: () => open(liveGame) }));
    await settle();
    const streamCall = h.calls.find((call) => call.url.includes(streamPath));
    h.watcher.setVisible(false);
    expect(streamCall?.signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(failureWaitMs * 2);
    expect(h.calls).toHaveLength(3);
    h.watcher.setVisible(true);
    await settle();
    expect(urlKinds(h)).toEqual(["status", "current", "stream", "status", "stream"]);
    expect(h.last().board.kind).toBe("live");
  });

  test("reconnects after a dropped stream, backing off from 2 s, and never moves the board back", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(), stream: () => closed(liveGame) }));
    await vi.advanceTimersByTimeAsync(reconnectDelayMs(1) + reconnectDelayMs(2) + reconnectDelayMs(3));
    expect(h.callsTo(streamPath)).toEqual([0, firstReconnectMs, firstReconnectMs * 3, firstReconnectMs * 7]);
    const plies = h.states.map((state) => boardPly(state.board)).filter((ply) => ply >= 0);
    expect(plies).toEqual([...plies].sort((a, b) => a - b));
  });

  test("caps the reconnect backoff at a minute", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(reconnectDelayMs)).toEqual([2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000]);
  });

  test.each([
    ["a 429", () => json({ error: "Too many requests" }, 429)],
    ["a request that fails without a response", () => new TypeError("Failed to fetch")],
    ["a malformed line", () => closed(encoder.encode('{"id":"M2DMbQxu","speed":"warp"}\n'))],
  ])("waits a full minute before reopening a stream after %s", async (_, reply) => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(), stream: reply }));
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.callsTo(streamPath)).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(streamPath)).toHaveLength(2);
  });

  test("keeps the full minute after a failed stream when the tab is hidden and shown again", async () => {
    const h = begin(
      route({
        status: () => statusReply({ id: liveId }),
        currentGame: () => ongoing(),
        stream: () => json({ error: "Too many requests" }, 429),
      }),
    );
    await vi.advanceTimersByTimeAsync(3_000);
    h.watcher.setVisible(false);
    h.watcher.setVisible(true);
    await vi.advanceTimersByTimeAsync(failureWaitMs - 3_001);
    expect(h.calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.callsTo(statusPath)).toEqual([0, failureWaitMs]);
  });

  test("goes idle and resumes polling when the game's stream is not found", async () => {
    const h = begin(
      route({ status: () => statusReply({ id: liveId }), currentGame: () => ongoing(), stream: () => json({ error: "Not found" }, 404) }),
    );
    await settle();
    expect(h.last().board.kind).toBe("idle");
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.callsTo(statusPath)).toEqual([0, pollIntervalMs]);
  });
});

describe("chunk boundaries", () => {
  const head =
    '{"id":"abcdEFGH","createdAt":1796706850134,"speed":"blitz","rated":false,"players":{"white":{"user":{"id":"stonechessgo","name":"StoneChessGo","title":"BOT"},"rating":2373,"provisional":true},"black":{"user":{"id":"x","name":"Ñandú½é"},"rating":1500}}}';
  const lines = [
    head,
    '{"fen":"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1","wc":180,"bc":180}',
    '{"fen":"rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1","lm":"e2e4","wc":180,"bc":180}',
    "",
    '{"fen":"rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2","lm":"e7e5","wc":179,"bc":178}',
    '{"id":"abcdEFGH","status":{"id":31,"name":"resign"},"winner":"white","fen":"x","players":{}}',
    "{}",
  ];
  const bytes = encoder.encode(`${lines.join("\n")}\n`);

  async function finalGame(chunks: readonly Uint8Array[]): Promise<FinishedGame | undefined> {
    const h = harness(
      route({
        status: () => statusReply({ id: "abcdEFGH" }),
        currentGame: () => ongoing("abcdEFGH"),
        stream: () => ({ chunks, open: false }),
      }),
    );
    h.watcher.setVisible(true);
    await settle();
    h.watcher.stop();
    return h.last().lastGame;
  }

  test("builds the same last game wherever the stream's bytes are split", async () => {
    const whole = await finalGame([bytes]);
    expect(whole).toMatchObject({ status: "resign", position: { ply: 2 } });
    expect(whole?.head.players.black.name).toBe("Ñandú½é");
    for (let at = 0; at <= bytes.length; at += 1) {
      expect(await finalGame([bytes.slice(0, at), bytes.slice(at)])).toEqual(whole);
    }
  });
});
