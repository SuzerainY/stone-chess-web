import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { ProfileResult } from "./profile";
import { boardPly, initialWatchState, type WatchState } from "./watch";
import {
  createWatcher,
  failureWaitMs,
  firstReconnectMs,
  holdMs,
  pollIntervalMs,
  profileRefreshDelayMs,
  reconnectDelayMs,
  type Watcher,
} from "./watcher";

const username = "StoneChessGo";
const finishedId = "OX0b37XU";
const liveId = "M2DMbQxu";
const newId = "NEWgame1";

const encoder = new TextEncoder();
const fixture = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(`./testdata/${name}`, import.meta.url)));
const finishedGame = fixture("finished-game.ndjson");
const liveGame = fixture("live-game.ndjson");
const userJson = readFileSync(new URL("./testdata/user.json", import.meta.url), "utf8");

type Body = { readonly chunks: readonly Uint8Array[]; readonly open: boolean };
type Reply = Response | Body | Error;
type Handler = (url: string) => Reply;

function streamOf({ chunks, open }: Body, signal: AbortSignal | undefined): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(chunk));
      if (open) {
        signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
      } else {
        controller.close();
      }
    },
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
  readonly statusCalls: () => number[];
};

function harness(handler: Handler): Harness {
  const calls: Harness["calls"] = [];
  const states: WatchState[] = [];
  const profiles: ProfileResult[] = [];
  const start = Date.now();
  const fakeFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    const signal = init?.signal ?? undefined;
    calls.push({ url, at: Date.now() - start, signal });
    const reply = handler(url);
    if (reply instanceof Error) {
      return Promise.reject(reply);
    }
    return Promise.resolve(reply instanceof Response ? reply : streamOf(reply, signal));
  };
  const watcher = createWatcher({
    username,
    fetch: fakeFetch,
    random: () => 0.5,
    onChange: (state) => states.push(state),
    onProfile: (result) => profiles.push(result),
  });
  return {
    watcher,
    calls,
    states,
    profiles,
    last: () => states.at(-1) ?? initialWatchState,
    statusCalls: () => calls.filter((call) => call.url.includes("/api/users/status")).map((call) => call.at),
  };
}

type Routes = {
  readonly status: () => Reply;
  readonly stream?: () => Reply;
  readonly currentGame?: () => Reply;
  readonly user?: () => Reply;
};

function route(routes: Routes) {
  return (url: string): Reply => {
    if (url.includes("/api/stream/game/")) {
      return routes.stream?.() ?? json({}, 404);
    }
    if (url.includes("/current-game")) {
      return routes.currentGame?.() ?? json({ error: "Not found" }, 404);
    }
    if (url.includes("/api/user/")) {
      return routes.user?.() ?? new Response(userJson);
    }
    return routes.status();
  };
}

const unidentified = (): Response => json([{ id: "stonechessgo", name: username, online: true, playing: true }]);
const currentGame = (status: string): Response =>
  json({ id: liveId, variant: "standard", status, clock: { initial: 600, increment: 5 } });
const currentGameCalls = (h: Harness): number[] =>
  h.calls.filter((call) => call.url.includes("/current-game")).map((call) => call.at);

const closed = (bytes: Uint8Array): Body => ({ chunks: [bytes], open: false });
const open = (bytes: Uint8Array): Body => ({ chunks: [bytes], open: true });
const settle = () => vi.advanceTimersByTimeAsync(0);

let active: Watcher | undefined;

function begin(handler: Handler): Harness {
  const h = harness(handler);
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
    expect(h.statusCalls()).toEqual([0, pollIntervalMs, pollIntervalMs * 2]);
  });

  test("stops polling while the tab is hidden", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await settle();
    h.watcher.setVisible(false);
    await vi.advanceTimersByTimeAsync(failureWaitMs * 3);
    expect(h.statusCalls()).toEqual([0]);
  });

  test("polls at once when the tab becomes visible again", async () => {
    const h = begin(route({ status: () => statusReply() }));
    await settle();
    h.watcher.setVisible(false);
    await vi.advanceTimersByTimeAsync(3_000);
    h.watcher.setVisible(true);
    await settle();
    expect(h.statusCalls()).toEqual([0, 3_000]);
  });

  test("ignores a visible signal while the tab is already visible", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: () => open(liveGame) }));
    await settle();
    h.watcher.setVisible(true);
    await settle();
    expect(h.calls.map((call) => call.signal?.aborted ?? false)).toEqual([false, false]);
    expect(h.statusCalls()).toEqual([0]);
  });

  test("keeps the full minute after a 429 when the tab is hidden and shown again", async () => {
    const h = begin(route({ status: () => json({ error: "Too many requests" }, 429) }));
    await vi.advanceTimersByTimeAsync(3_000);
    h.watcher.setVisible(false);
    await vi.advanceTimersByTimeAsync(2_000);
    h.watcher.setVisible(true);
    await vi.advanceTimersByTimeAsync(failureWaitMs - 5_001);
    expect(h.statusCalls()).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.statusCalls()).toEqual([0, failureWaitMs]);
  });

  test.each([
    ["a 429", () => json({ error: "Too many requests" }, 429)],
    ["a request that fails without a response", () => new TypeError("Failed to fetch")],
    ["a response it cannot decode", () => json({ unexpected: true })],
  ])("waits a full minute after %s", async (_, reply) => {
    const h = begin(route({ status: reply }));
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.statusCalls()).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.statusCalls()).toEqual([0, failureWaitMs]);
  });
});

describe("a status that does not name the game", () => {
  test("looks up the current game and streams it", async () => {
    const h = begin(route({ status: unidentified, currentGame: () => currentGame("started"), stream: () => open(liveGame) }));
    await settle();
    expect(currentGameCalls(h)).toEqual([0]);
    expect(h.calls.map((call) => call.url)).toContain(`https://lichess.org/api/stream/game/${liveId}`);
    expect(h.last()).toMatchObject({ presence: "playing", board: { kind: "live" } });
  });

  test("does not look up the current game when the status names it", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: () => open(liveGame) }));
    await settle();
    expect(currentGameCalls(h)).toEqual([]);
  });

  test("reads the bot as online when its current game has ended", async () => {
    const h = begin(route({ status: unidentified, currentGame: () => currentGame("mate") }));
    await settle();
    expect(h.last()).toMatchObject({ presence: "online", board: { kind: "idle" } });
    expect(h.calls.filter((call) => call.url.includes("/stream/"))).toEqual([]);
  });

  test("waits a full minute when the current-game lookup fails", async () => {
    const h = begin(route({ status: unidentified, currentGame: () => json({ error: "Too many requests" }, 429) }));
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.statusCalls()).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.statusCalls()).toEqual([0, failureWaitMs]);
    expect(currentGameCalls(h)).toEqual([0, failureWaitMs]);
  });
});

describe("streaming a game", () => {
  test("streams the game the poll finds and freezes its final position and result", async () => {
    const h = begin(route({ status: () => statusReply({ id: finishedId }), stream: () => closed(finishedGame) }));
    await settle();
    expect(h.calls.map((call) => call.url)).toContain(`https://lichess.org/api/stream/game/${finishedId}`);
    expect(h.last().board).toMatchObject({
      kind: "over",
      game: { status: "mate", winner: "black", timeControl: "10+5", position: { ply: 82 } },
    });
  });

  test("does not poll while a stream is open", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: () => open(liveGame) }));
    await vi.advanceTimersByTimeAsync(pollIntervalMs * 5);
    expect(h.statusCalls()).toEqual([0]);
    expect(h.last().board.kind).toBe("live");
  });

  test("holds the result for 60 s, then goes idle", async () => {
    const h = begin(route({ status: () => statusReply({ id: finishedId }), stream: () => closed(finishedGame) }));
    await vi.advanceTimersByTimeAsync(holdMs - 1);
    expect(h.last().board.kind).toBe("over");
    await vi.advanceTimersByTimeAsync(1);
    expect(h.last().board.kind).toBe("idle");
  });

  test("resumes polling 10 s after the stream ends, without cutting the hold short", async () => {
    let playing = true;
    const h = begin(
      route({ status: () => statusReply(playing ? { id: finishedId } : undefined), stream: () => closed(finishedGame) }),
    );
    await settle();
    playing = false;
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.statusCalls()).toEqual([0, pollIntervalMs]);
    expect(h.last()).toMatchObject({ presence: "online", board: { kind: "over" } });
  });

  test("ends the hold at once when the poll finds a new game", async () => {
    let gameId = finishedId;
    const h = begin(route({ status: () => statusReply({ id: gameId }), stream: () => closed(finishedGame) }));
    await settle();
    gameId = newId;
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.last().board).toMatchObject({ kind: "connecting", gameId: newId });
  });

  test("refreshes the profile 5 s after a rated game ends", async () => {
    const h = begin(route({ status: () => statusReply({ id: finishedId }), stream: () => closed(finishedGame) }));
    await vi.advanceTimersByTimeAsync(profileRefreshDelayMs - 1);
    expect(h.profiles).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.profiles).toMatchObject([{ ok: true, profile: { gamesPlayed: 25 } }]);
  });

  test("does not refresh the profile after a casual game", async () => {
    const casual = new TextDecoder().decode(finishedGame).replaceAll('"rated":true', '"rated":false');
    const h = begin(route({ status: () => statusReply({ id: finishedId }), stream: () => closed(encoder.encode(casual)) }));
    await vi.advanceTimersByTimeAsync(holdMs);
    expect(h.calls.filter((call) => call.url.includes("/api/user/"))).toEqual([]);
  });

  test("waits a full minute before the next poll when the profile refresh gets a 429", async () => {
    let playing = true;
    const h = begin(
      route({
        status: () => statusReply(playing ? { id: finishedId } : undefined),
        stream: () => closed(finishedGame),
        user: () => json({ error: "Too many requests" }, 429),
      }),
    );
    await settle();
    playing = false;
    await vi.advanceTimersByTimeAsync(profileRefreshDelayMs + failureWaitMs - 1);
    expect(h.statusCalls()).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.statusCalls()).toEqual([0, profileRefreshDelayMs + failureWaitMs]);
  });

  test("keeps the server's stats when the profile refresh fails", async () => {
    const h = begin(
      route({
        status: () => statusReply({ id: finishedId }),
        stream: () => closed(finishedGame),
        user: () => json({ error: "Too many requests" }, 429),
      }),
    );
    await vi.advanceTimersByTimeAsync(profileRefreshDelayMs);
    expect(h.profiles).toEqual([]);
  });

  test("only links to a game in another variant, without opening a stream", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId, variant: "chess960" }) }));
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.last().board).toEqual({ kind: "elsewhere", gameId: liveId });
    expect(h.calls.filter((call) => call.url.includes("/stream/"))).toEqual([]);
  });
});

describe("stream failures", () => {
  test("aborts the stream when the tab is hidden, and reconnects when the poll finds the game again", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: () => open(liveGame) }));
    await settle();
    const streamCall = h.calls.find((call) => call.url.includes("/stream/"));
    h.watcher.setVisible(false);
    expect(streamCall?.signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(failureWaitMs * 2);
    expect(h.calls).toHaveLength(2);
    h.watcher.setVisible(true);
    await settle();
    expect(h.calls.map((call) => call.url.includes("/stream/"))).toEqual([false, true, false, true]);
    expect(h.last().board.kind).toBe("live");
  });

  test("reconnects after a dropped stream, backing off from 2 s, and never moves the board back", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: () => closed(liveGame) }));
    await vi.advanceTimersByTimeAsync(reconnectDelayMs(1) + reconnectDelayMs(2) + reconnectDelayMs(3));
    const streams = h.calls.filter((call) => call.url.includes("/stream/")).map((call) => call.at);
    expect(streams).toEqual([0, firstReconnectMs, firstReconnectMs * 3, firstReconnectMs * 7]);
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
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: reply }));
    await vi.advanceTimersByTimeAsync(failureWaitMs - 1);
    expect(h.calls.filter((call) => call.url.includes("/stream/"))).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.calls.filter((call) => call.url.includes("/stream/"))).toHaveLength(2);
  });

  test("keeps the full minute after a failed stream when the tab is hidden and shown again", async () => {
    const h = begin(
      route({ status: () => statusReply({ id: liveId }), stream: () => json({ error: "Too many requests" }, 429) }),
    );
    await vi.advanceTimersByTimeAsync(3_000);
    h.watcher.setVisible(false);
    h.watcher.setVisible(true);
    await vi.advanceTimersByTimeAsync(failureWaitMs - 3_001);
    expect(h.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.statusCalls()).toEqual([0, failureWaitMs]);
  });

  test("goes idle and resumes polling when the game's stream is not found", async () => {
    const h = begin(route({ status: () => statusReply({ id: liveId }), stream: () => json({ error: "Not found" }, 404) }));
    await settle();
    expect(h.last().board.kind).toBe("idle");
    await vi.advanceTimersByTimeAsync(pollIntervalMs);
    expect(h.statusCalls()).toEqual([0, pollIntervalMs]);
  });
});

describe("chunk boundaries", () => {
  const head =
    '{"id":"abcdEFGH","speed":"blitz","rated":false,"players":{"white":{"user":{"id":"stonechessgo","name":"StoneChessGo","title":"BOT"},"rating":2373,"provisional":true},"black":{"user":{"id":"x","name":"Ñandú½é"},"rating":1500}}}';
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

  async function finalBoard(chunks: readonly Uint8Array[]): Promise<WatchState["board"]> {
    const h = harness(route({ status: () => statusReply({ id: "abcdEFGH" }), stream: () => ({ chunks, open: false }) }));
    h.watcher.setVisible(true);
    await settle();
    h.watcher.stop();
    return h.last().board;
  }

  test("builds the same final board wherever the stream's bytes are split", async () => {
    const whole = await finalBoard([bytes]);
    expect(whole).toMatchObject({ kind: "over", game: { status: "resign", position: { ply: 2 } } });
    expect(whole.kind === "over" && whole.game.head.players.black.name).toBe("Ñandú½é");
    for (let at = 0; at <= bytes.length; at += 1) {
      expect(await finalBoard([bytes.slice(0, at), bytes.slice(at)])).toEqual(whole);
    }
  });
});
