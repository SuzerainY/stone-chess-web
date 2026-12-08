import { decodeCurrentGame } from "./current-game";
import { currentGameUrl, gameStreamUrl, statusUrl, userUrl } from "./endpoints";
import { userIdOf } from "./game";
import { appendChunk } from "./ndjson";
import { profileResultOf, type ProfileResult } from "./profile";
import { decodeStatus, type BotStatus } from "./status";
import { decodeStreamLine, type StreamLine } from "./stream-line";
import {
  boardGameId,
  boardPly,
  initialWatchState,
  reduceWatch,
  wantsStream,
  type WatchEvent,
  type WatchState,
} from "./watch";

export const pollIntervalMs = 10_000;
export const failureWaitMs = 60_000;
export const holdMs = 60_000;
export const profileRefreshDelayMs = 5_000;
export const firstReconnectMs = 2_000;

const pollJitter = 0.2;

export type WatcherOptions = {
  readonly username: string;
  readonly fetch: typeof fetch;
  readonly random: () => number;
  readonly onChange: (state: WatchState) => void;
  readonly onProfile: (result: ProfileResult) => void;
};

export type Watcher = {
  readonly setVisible: (visible: boolean) => void;
  readonly stop: () => void;
};

type StreamOutcome = "closed" | "failed" | "gone" | "aborted";

type Timer = ReturnType<typeof setTimeout> | undefined;

export function reconnectDelayMs(drops: number): number {
  return Math.min(firstReconnectMs * 2 ** Math.max(drops - 1, 0), failureWaitMs);
}

function streamFailureOf(status: number): StreamOutcome {
  return status === 404 ? "gone" : "failed";
}

export function createWatcher(options: WatcherOptions): Watcher {
  const botId = userIdOf(options.username);
  let state = initialWatchState;
  let visible = false;
  let poller: AbortController | undefined;
  let stream: AbortController | undefined;
  let pollTimer: Timer;
  let streamTimer: Timer;
  let holdTimer: Timer;
  let profileTimer: Timer;
  let drops = 0;
  let resumeAt = 0;

  function cancel(timer: Timer): undefined {
    clearTimeout(timer);
    return undefined;
  }

  function backOff(): void {
    resumeAt = Date.now() + failureWaitMs;
  }

  function dispatch(events: readonly WatchEvent[]): void {
    const previous = state.board;
    state = events.reduce(reduceWatch, state);
    options.onChange(state);
    if (previous.kind !== "over" && state.board.kind === "over") {
      startHold(state.board.game.head.rated);
    }
    if (previous.kind === "over" && state.board.kind !== "over") {
      holdTimer = cancel(holdTimer);
    }
    openStreamIfWanted();
  }

  function startHold(rated: boolean): void {
    holdTimer = setTimeout(() => {
      holdTimer = undefined;
      dispatch([{ type: "holdExpired" }]);
    }, holdMs);
    if (rated) {
      profileTimer = setTimeout(refreshProfile, profileRefreshDelayMs);
    }
  }

  async function refreshProfile(): Promise<void> {
    profileTimer = undefined;
    try {
      const response = await options.fetch(userUrl(options.username));
      const result = response.ok ? profileResultOf(await response.json()) : undefined;
      if (result?.ok === true) {
        options.onProfile(result);
        return;
      }
      backOff();
    } catch {
      backOff();
    }
  }

  function schedulePoll(delayMs: number): void {
    pollTimer = cancel(pollTimer);
    pollTimer = setTimeout(() => void poll(), delayMs);
  }

  function nextPollMs(): number {
    return pollIntervalMs * (1 - pollJitter + 2 * pollJitter * options.random());
  }

  async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
    try {
      const response = await options.fetch(url, { signal, headers: { Accept: "application/json" } });
      return response.ok ? await response.json() : undefined;
    } catch {
      return undefined;
    }
  }

  async function readStatus(signal: AbortSignal): Promise<BotStatus | undefined> {
    const reading = decodeStatus(await fetchJson(statusUrl(options.username), signal), botId);
    if (reading?.kind !== "playingUnidentified") {
      return reading;
    }
    return decodeCurrentGame(await fetchJson(currentGameUrl(options.username), signal));
  }

  async function poll(): Promise<void> {
    pollTimer = undefined;
    const backOffLeftMs = resumeAt - Date.now();
    if (backOffLeftMs > 0) {
      schedulePoll(backOffLeftMs);
      return;
    }
    const controller = new AbortController();
    poller = controller;
    const status = await readStatus(controller.signal);
    if (poller !== controller) {
      return;
    }
    poller = undefined;
    if (status === undefined) {
      backOff();
      schedulePoll(failureWaitMs);
      return;
    }
    dispatch([{ type: "status", status }]);
    if (!wantsStream(state.board)) {
      schedulePoll(nextPollMs());
    }
  }

  function openStreamIfWanted(): void {
    const gameId = boardGameId(state.board);
    if (visible && wantsStream(state.board) && gameId !== undefined && !stream && !streamTimer) {
      void watchGame(gameId);
    }
  }

  function linesOf(texts: readonly string[]): readonly StreamLine[] | undefined {
    const lines = texts.map((text) => decodeStreamLine(text, botId));
    return lines.every((line) => line !== undefined) ? lines : undefined;
  }

  function applyLines(lines: readonly StreamLine[]): void {
    const pliesBefore = boardPly(state.board);
    dispatch(lines.map((line) => ({ type: "line", line })));
    if (boardPly(state.board) > pliesBefore) {
      drops = 0;
    }
  }

  async function readLines(body: ReadableStream<Uint8Array>): Promise<StreamOutcome> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let rest = "";
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        return "closed";
      }
      const split = appendChunk(rest, decoder.decode(chunk.value, { stream: true }));
      rest = split.rest;
      const lines = linesOf(split.lines);
      if (lines === undefined) {
        await reader.cancel();
        return "failed";
      }
      applyLines(lines);
    }
  }

  async function readStream(gameId: string, signal: AbortSignal): Promise<StreamOutcome> {
    try {
      const response = await options.fetch(gameStreamUrl(gameId), { signal });
      return response.ok && response.body ? await readLines(response.body) : streamFailureOf(response.status);
    } catch {
      return signal.aborted ? "aborted" : "failed";
    }
  }

  async function watchGame(gameId: string): Promise<void> {
    const controller = new AbortController();
    stream = controller;
    const outcome = await readStream(gameId, controller.signal);
    if (stream !== controller) {
      return;
    }
    stream = undefined;
    afterStream(outcome);
  }

  function retryStream(delayMs: number): void {
    streamTimer = setTimeout(() => {
      streamTimer = undefined;
      openStreamIfWanted();
    }, delayMs);
  }

  function afterStream(outcome: StreamOutcome): void {
    if (outcome === "gone") {
      dispatch([{ type: "streamGone" }]);
    }
    if (!wantsStream(state.board)) {
      schedulePoll(nextPollMs());
      return;
    }
    if (outcome === "closed") {
      drops += 1;
      retryStream(reconnectDelayMs(drops));
      return;
    }
    backOff();
    retryStream(failureWaitMs);
  }

  function hide(): void {
    visible = false;
    poller?.abort();
    stream?.abort();
    poller = undefined;
    stream = undefined;
    pollTimer = cancel(pollTimer);
    streamTimer = cancel(streamTimer);
  }

  return {
    setVisible(next) {
      if (next === visible) {
        return;
      }
      hide();
      if (next) {
        visible = true;
        void poll();
      }
    },
    stop() {
      hide();
      holdTimer = cancel(holdTimer);
      profileTimer = cancel(profileTimer);
    },
  };
}
