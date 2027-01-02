import type { Chess } from "chessops/chess";
import { makeSan } from "chessops/san";
import type { ByColor, NormalMove } from "chessops/types";

import { playContent } from "@/content/play";
import type { Engine, SearchOutcome } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";
import type { Line } from "@/game/rules";
import { nodesAlong, type Path } from "@/game/tree";

import { remainingMs } from "./clock";
import { drawCheckGo, type DrawOfferStatus } from "./draw-offer";
import {
  answerDrawOffer,
  canOfferDraw,
  clockReading,
  flag,
  isPlayerTurn,
  isStoneTurn,
  lineOf,
  movesOf,
  newGame,
  pause,
  playerColor,
  playPlayerMove,
  playStoneMove,
  resign,
  resume,
  startFen,
  takeBack,
  type GameEnd,
  type PlayGame,
  type PlaySettings,
} from "./game";
import { levelStrengths } from "./levels";
import { openingPositions, tableCandidates } from "./opening-variety";
import { replyDelayMs, replyFacts, type ReplyTiming } from "./pacing";
import { seededRandom } from "./random";
import { outcomeFor, withOutcome, type PlayRecord } from "./record";
import { endSentence } from "./result-text";
import { chooseStoneMove, searchWhile, type StoneChoice } from "./stone-move";

export type EngineStatus = "loading" | "ready" | "failed";

export type PlayView = {
  readonly game: PlayGame | undefined;
  readonly now: number;
  readonly engine: EngineStatus;
  readonly record: PlayRecord;
  readonly announcement: string;
  readonly drawOffer: DrawOfferStatus;
};

export type PlayDependencies = {
  readonly now: () => number;
  readonly loadRecord: () => PlayRecord;
  readonly saveRecord: (record: PlayRecord) => void;
  readonly connectEngine: (onStatus: (status: EngineStatus) => void) => Engine;
  readonly every: (ms: number, task: () => void) => () => void;
  readonly after: (ms: number, task: () => void) => () => void;
  readonly seed: () => number;
};

export type PlayController = {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => PlayView;
  readonly connect: () => () => void;
  readonly start: (settings: PlaySettings, start: Chess) => void;
  readonly move: (move: NormalMove) => void;
  readonly premove: (move: NormalMove) => void;
  readonly takeBack: () => void;
  readonly offerDraw: () => void;
  readonly resign: () => void;
  readonly leave: () => void;
  readonly setVisible: (visible: boolean) => void;
};

export const tickMs = 100;

type Commit = {
  readonly spoken?: string;
  readonly drawDeclined?: boolean;
};

type StoneReply = {
  readonly kind: "reply";
  readonly search: number;
  readonly startedAt: number;
  cancelPacing: (() => void) | undefined;
};

type DrawCheck = {
  readonly kind: "drawCheck";
  readonly search: number;
  readonly path: Path;
  readonly clockMs: ByColor<number> | undefined;
};

type EngineJob = StoneReply | DrawCheck;

function outlives(job: EngineJob, next: PlayGame): boolean {
  switch (job.kind) {
    case "reply":
      return isStoneTurn(next, lineOf(next));
    case "drawCheck":
      return next.end === undefined && next.path === job.path;
  }
}

export function createPlayController(deps: PlayDependencies): PlayController {
  const listeners = new Set<() => void>();
  let view: PlayView = {
    game: undefined,
    now: deps.now(),
    engine: "loading",
    record: deps.loadRecord(),
    announcement: "",
    drawOffer: "none",
  };
  let engine: Engine | undefined;
  let searches = 0;
  let job: EngineJob | undefined;
  let random = seededRandom(deps.seed());

  function update(changes: Partial<PlayView>) {
    view = { ...view, ...changes };
    listeners.forEach((listener) => listener());
  }

  function recorded(game: PlayGame, end: GameEnd): PlayRecord {
    const record = withOutcome(view.record, game.settings.level, outcomeFor(end.winner, playerColor(game)));
    deps.saveRecord(record);
    return record;
  }

  function nextSearch(): number {
    searches += 1;
    return searches;
  }

  function abandonJob() {
    const abandoned = job;
    job = undefined;
    if (abandoned === undefined) {
      return;
    }
    if (abandoned.kind === "reply" && abandoned.cancelPacing !== undefined) {
      abandoned.cancelPacing();
      return;
    }
    engine?.restart();
  }

  function drawOfferStatus(declined: boolean): DrawOfferStatus {
    if (job?.kind === "drawCheck") {
      return "considering";
    }
    return declined ? "declined" : "none";
  }

  function commit(next: PlayGame, now: number, { spoken, drawDeclined = false }: Commit = {}) {
    if (next === view.game) {
      return;
    }
    const end = next.end;
    const finished = view.game?.end === undefined && end !== undefined;
    const ending = finished ? endSentence(end, playerColor(next), playContent.result.ends) : undefined;
    const announcement = [spoken, ending].filter((part) => part !== undefined);
    const record = finished ? recorded(next, end) : view.record;
    if (job !== undefined && !outlives(job, next)) {
      abandonJob();
    }
    update({ game: next, now, record, announcement: announcement.join(" "), drawOffer: drawOfferStatus(drawDeclined) });
    requestStoneMove(next);
  }

  function playStone(game: PlayGame, line: Line, move: NormalMove) {
    const now = deps.now();
    commit(playStoneMove(game, move, now), now, {
      spoken: playContent.game.stonePlayed(makeSan(line.current, move)),
    });
  }

  function replyTiming(game: PlayGame, current: StoneReply, now: number): ReplyTiming {
    const clock = game.clock;
    return {
      searchMs: now - current.startedAt,
      clock:
        clock === undefined
          ? undefined
          : { remainingMs: remainingMs(clock, game.settings.stoneColor, now), incrementMs: clock.control.incrementMs },
    };
  }

  function pace(current: StoneReply, move: NormalMove) {
    const game = view.game;
    const line = game === undefined ? undefined : lineOf(game);
    if (game === undefined || line === undefined || !isStoneTurn(game, line) || !line.current.isLegal(move)) {
      job = undefined;
      update({ engine: "failed" });
      return;
    }
    const level = game.settings.level;
    const fromTable = tableCandidates(openingPositions, line.current, level).length > 0;
    const facts = replyFacts(line, nodesAlong(game.tree, game.path).at(-1)?.move, move, fromTable);
    const delay = replyDelayMs(levelStrengths[level], facts, replyTiming(game, current, deps.now()), random());
    current.cancelPacing = deps.after(delay, () => {
      if (job === current && view.game !== undefined) {
        job = undefined;
        playStone(view.game, lineOf(view.game), move);
      }
    });
  }

  function receive(outcome: StoneChoice, search: number) {
    const current = job;
    if (current?.kind !== "reply" || current.search !== search) {
      return;
    }
    switch (outcome.kind) {
      case "move":
        pace(current, outcome.move);
        return;
      case "failed":
        job = undefined;
        update({ engine: "failed" });
        return;
      case "cancelled":
        job = undefined;
        return;
    }
  }

  function requestStoneMove(game: PlayGame) {
    if (engine === undefined || job !== undefined || !isStoneTurn(game, lineOf(game))) {
      return;
    }
    const search = nextSearch();
    const startedAt = deps.now();
    const current: StoneReply = { kind: "reply", search, startedAt, cancelPacing: undefined };
    job = current;
    const searcher = engine;
    const stoneSearch = searchWhile(() => job === current, (request) => searcher.search(request));
    chooseStoneMove(game, openingPositions, stoneSearch, random, startedAt).then((outcome) => receive(outcome, search));
  }

  function answerDraw(outcome: SearchOutcome, search: number) {
    const current = job;
    if (current?.kind !== "drawCheck" || current.search !== search) {
      return;
    }
    job = undefined;
    switch (outcome.kind) {
      case "move":
        withGame((game, now) => {
          const answered = answerDrawOffer(game, outcome.score, current.clockMs, now);
          commit(answered, now, { drawDeclined: answered.end === undefined });
        });
        return;
      case "failed":
        update({ engine: "failed", drawOffer: "none" });
        return;
      case "cancelled":
        return;
    }
  }

  function checkDrawOffer(game: PlayGame, now: number) {
    const line = lineOf(game);
    if (engine === undefined || job !== undefined || view.engine === "failed" || !canOfferDraw(game, line)) {
      return;
    }
    const search = nextSearch();
    job = { kind: "drawCheck", search, path: game.path, clockMs: clockReading(game, now) };
    update({ drawOffer: "considering" });
    engine
      .search({ position: positionCommand(startFen(game), movesOf(game)), go: drawCheckGo, rootTurn: line.current.turn })
      .then((outcome) => answerDraw(outcome, search));
  }

  function withGame(change: (game: PlayGame, now: number) => void) {
    if (view.game !== undefined) {
      change(view.game, deps.now());
    }
  }

  function tick() {
    withGame((game, now) => {
      const clock = game.clock;
      if (game.end !== undefined || clock === undefined || clock.running === undefined || clock.paused) {
        return;
      }
      const flagged = flag(game, now);
      if (flagged === game) {
        update({ now });
        return;
      }
      commit(flagged, now);
    });
  }

  function playPlayer(move: NormalMove, spoken: string | undefined) {
    withGame((game, now) => {
      const line = lineOf(game);
      if (isPlayerTurn(game, line) && line.current.isLegal(move)) {
        commit(playPlayerMove(game, move, now), now, { spoken });
      }
    });
  }

  function connectEngine() {
    const connected = deps.connectEngine((status) => engine === connected && update({ engine: status }));
    engine = connected;
  }

  function disconnectEngine() {
    engine?.dispose();
    engine = undefined;
  }

  function reconnectFailedEngine() {
    if (view.engine === "failed") {
      disconnectEngine();
      update({ engine: "loading" });
      connectEngine();
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    view: () => view,
    connect() {
      connectEngine();
      const stopTicking = deps.every(tickMs, tick);
      if (view.game !== undefined) {
        requestStoneMove(view.game);
      }
      return () => {
        stopTicking();
        if (job?.kind === "reply") {
          job.cancelPacing?.();
        }
        job = undefined;
        disconnectEngine();
      };
    },
    start(settings, start) {
      abandonJob();
      random = seededRandom(deps.seed());
      reconnectFailedEngine();
      engine?.newGame();
      const now = deps.now();
      commit(newGame(settings, start, now), now);
    },
    move(move) {
      playPlayer(move, undefined);
    },
    premove(move) {
      playPlayer(move, view.announcement);
    },
    takeBack() {
      withGame((game, now) => commit(takeBack(game, now), now));
    },
    offerDraw() {
      withGame(checkDrawOffer);
    },
    resign() {
      withGame((game, now) => commit(resign(game, now), now));
    },
    leave() {
      abandonJob();
      update({ game: undefined, announcement: "", drawOffer: "none" });
    },
    setVisible(visible) {
      withGame((game, now) => commit(visible ? resume(game, now) : pause(game, now), now));
    },
  };
}
