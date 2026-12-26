import { decodeCurrentGame, statusOfCurrentGame, type CurrentGame } from "./current-game";
import { currentGameUrl, gameStreamUrl, jsonType, lastGamesUrl, ndjsonType, statusUrl, userUrl } from "./endpoints";
import { userIdOf } from "./game";
import { ratingAfterGame } from "./game-rating";
import { isObject, parseJson } from "./json";
import { decodeLastGame } from "./last-game";
import { appendChunk } from "./ndjson";
import { lacksAPerf, profileResultOf, profileWith, type ProfileResult } from "./profile";
import { decodeStatus, type BotStatus } from "./status";
import { decodeStreamLine, type StreamLine } from "./stream-line";
import { boardGameId, boardPly, reduceWatch, wantsGameLookup, wantsStream, type WatchEvent, type WatchState } from "./watch";

export const pollIntervalMs = 10_000;
export const failureWaitMs = 60_000;
export const firstReconnectMs = 2_000;

const pollJitter = 0.2;

export type WatcherOptions = {
  readonly username: string;
  readonly fetch: typeof fetch;
  readonly random: () => number;
  readonly initialState: WatchState;
  readonly onChange: (state: WatchState) => void;
  readonly onProfile: (result: ProfileResult) => void;
  readonly serverProfile: ProfileResult;
};

export type Watcher = {
  readonly setVisible: (visible: boolean) => void;
  readonly stop: () => void;
};

type StreamOutcome = "closed" | "failed" | "gone" | "aborted";

type Timer = ReturnType<typeof setTimeout> | undefined;

type Step = (signal: AbortSignal) => Promise<Next>;

type Next = {
  readonly step: Step;
  readonly delayMs: number;
};

type PollReading = {
  readonly events: readonly WatchEvent[];
  readonly failed: boolean;
};

const failedReading: PollReading = { events: [], failed: true };

export function reconnectDelayMs(drops: number): number {
  return Math.min(firstReconnectMs * 2 ** Math.max(drops - 1, 0), failureWaitMs);
}

function streamFailureOf(status: number): StreamOutcome {
  return status === 404 ? "gone" : "failed";
}

const statusEvent = (status: BotStatus): WatchEvent => ({ type: "status", status });
const currentGameEvent = (game: CurrentGame): WatchEvent => ({ type: "currentGame", game });

export function createWatcher(options: WatcherOptions): Watcher {
  const botId = userIdOf(options.username);
  let state = options.initialState;
  let visible = false;
  let job: AbortController | undefined;
  let timer: Timer;
  let drops = 0;
  let resumeAt = 0;
  let lastGameChecked = false;
  let profile = options.serverProfile;
  let profileMissing = lacksAPerf(options.serverProfile);

  function dispatch(events: readonly WatchEvent[]): void {
    state = events.reduce(reduceWatch, state);
    options.onChange(state);
  }

  function backOff(): void {
    resumeAt = Date.now() + failureWaitMs;
  }

  function schedule(next: Next): void {
    const delayMs = Math.max(next.delayMs, resumeAt - Date.now());
    if (delayMs <= 0) {
      void run(next.step);
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      void run(next.step);
    }, delayMs);
  }

  async function run(step: Step): Promise<void> {
    const controller = new AbortController();
    job = controller;
    const next = await step(controller.signal);
    if (job === controller) {
      job = undefined;
      schedule(next);
    }
  }

  const polling = (delayMs: number): Next => ({ step: poll, delayMs });
  const streaming = (gameId: string, delayMs: number): Next => ({ step: (signal) => watchGame(gameId, signal), delayMs });

  function nextPollMs(): number {
    return pollIntervalMs * (1 - pollJitter + 2 * pollJitter * options.random());
  }

  async function fetchText(url: string, accept: string, signal: AbortSignal): Promise<string | undefined> {
    try {
      const response = await options.fetch(url, { signal, headers: { Accept: accept } });
      return response.ok ? await response.text() : undefined;
    } catch {
      return undefined;
    }
  }

  async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
    const text = await fetchText(url, jsonType, signal);
    return text === undefined ? undefined : parseJson(text);
  }

  function noteCurrentGame(json: unknown): CurrentGame | undefined {
    const game = decodeCurrentGame(json, botId);
    lastGameChecked ||= game !== undefined && game.kind !== "ongoing";
    return game;
  }

  async function readCurrentGame(signal: AbortSignal): Promise<CurrentGame | undefined> {
    return noteCurrentGame(await fetchJson(currentGameUrl(options.username), signal));
  }

  async function readLastGame(signal: AbortSignal): Promise<CurrentGame | undefined> {
    const text = await fetchText(lastGamesUrl(options.username), ndjsonType, signal);
    const game = text === undefined ? undefined : decodeLastGame(text, botId);
    lastGameChecked ||= game !== undefined;
    return game;
  }

  async function readUnidentified(signal: AbortSignal): Promise<PollReading> {
    const game = await readCurrentGame(signal);
    return game === undefined
      ? failedReading
      : { events: [statusEvent(statusOfCurrentGame(game)), currentGameEvent(game)], failed: false };
  }

  async function readPoll(signal: AbortSignal): Promise<PollReading> {
    const reading = decodeStatus(await fetchJson(statusUrl(options.username), signal), botId);
    if (reading === undefined) {
      return failedReading;
    }
    if (reading.kind === "playingUnidentified") {
      return readUnidentified(signal);
    }
    if (!wantsGameLookup(state, reading, lastGameChecked)) {
      return { events: [statusEvent(reading)], failed: false };
    }
    const game = await (reading.kind === "playing" ? readCurrentGame : readLastGame)(signal);
    const gameEvents = game === undefined ? [] : [currentGameEvent(game)];
    return { events: [statusEvent(reading), ...gameEvents], failed: game === undefined };
  }

  async function poll(signal: AbortSignal): Promise<Next> {
    const reading = await readPoll(signal);
    if (signal.aborted) {
      return polling(0);
    }
    if (reading.failed) {
      backOff();
    }
    dispatch(reading.events);
    const gameId = boardGameId(state.board);
    if (wantsStream(state.board) && gameId !== undefined) {
      return streaming(gameId, 0);
    }
    return polling(reading.failed ? failureWaitMs : nextPollMs());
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

  async function watchGame(gameId: string, signal: AbortSignal): Promise<Next> {
    const outcome = await readStream(gameId, signal);
    if (outcome === "aborted") {
      return polling(0);
    }
    if (outcome === "gone") {
      dispatch([{ type: "streamGone" }]);
    }
    return afterStream(gameId, outcome);
  }

  function afterStream(gameId: string, outcome: StreamOutcome): Next {
    if (state.finishedGameId === gameId) {
      return { step: readFinalGame, delayMs: 0 };
    }
    if (!wantsStream(state.board)) {
      return polling(nextPollMs());
    }
    if (outcome === "closed") {
      drops += 1;
      return streaming(gameId, reconnectDelayMs(drops));
    }
    backOff();
    return streaming(gameId, failureWaitMs);
  }

  function showProfile(next: ProfileResult): void {
    profile = next;
    options.onProfile(next);
  }

  function updateRating(game: unknown): void {
    const rating = isObject(game) ? ratingAfterGame(game, botId) : undefined;
    if (rating !== undefined) {
      showProfile(profileWith(profile, rating.perf, rating.rating));
    }
  }

  async function readFinalGame(signal: AbortSignal): Promise<Next> {
    const json = await fetchJson(currentGameUrl(options.username), signal);
    const game = noteCurrentGame(json);
    if (signal.aborted) {
      return polling(0);
    }
    if (game === undefined) {
      backOff();
    } else {
      dispatch([currentGameEvent(game)]);
      updateRating(json);
    }
    return polling(nextPollMs());
  }

  async function fillMissingProfile(signal: AbortSignal): Promise<Next> {
    const result = profileResultOf(await fetchJson(userUrl(options.username), signal));
    if (signal.aborted) {
      return polling(0);
    }
    profileMissing = false;
    if (result.ok) {
      showProfile(result);
    } else {
      backOff();
    }
    return polling(0);
  }

  const firstStep = (): Next => (profileMissing ? { step: fillMissingProfile, delayMs: 0 } : polling(0));

  function hide(): void {
    visible = false;
    job?.abort();
    job = undefined;
    clearTimeout(timer);
    timer = undefined;
  }

  return {
    setVisible(next) {
      if (next === visible) {
        return;
      }
      hide();
      if (next) {
        visible = true;
        lastGameChecked = false;
        schedule(firstStep());
      }
    },
    stop: hide,
  };
}
