import type { Chess } from "chessops/chess";
import { makeSan } from "chessops/san";
import type { NormalMove } from "chessops/types";

import { playContent } from "@/content/play";
import type { Engine, SearchOutcome } from "@/engine/engine";
import type { Score } from "@/engine/score";
import { positionCommand } from "@/engine/uci";
import { legalMoveCount } from "@/game/moves";
import type { Line } from "@/game/rules";
import { nodesAlong } from "@/game/tree";

import {
  flag,
  isPlayerTurn,
  isStoneTurn,
  lineOf,
  newGame,
  offerDraw,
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
import { remainingMs } from "./clock";
import { levelStrengths } from "./levels";
import { isRecapture, replyDelayMs, type ReplyTiming } from "./pacing";
import { outcomeFor, withOutcome, type PlayRecord } from "./record";
import { endSentence } from "./result-text";
import { goCommand } from "./search-request";

export type EngineStatus = "loading" | "ready" | "failed";

export type PlayView = {
  readonly game: PlayGame | undefined;
  readonly now: number;
  readonly engine: EngineStatus;
  readonly record: PlayRecord;
  readonly announcement: string;
  readonly drawDeclined: boolean;
};

export type PlayDependencies = {
  readonly now: () => number;
  readonly loadRecord: () => PlayRecord;
  readonly saveRecord: (record: PlayRecord) => void;
  readonly connectEngine: (onStatus: (status: EngineStatus) => void) => Engine;
  readonly every: (ms: number, task: () => void) => () => void;
  readonly after: (ms: number, task: () => void) => () => void;
  readonly random: () => number;
};

export type PlayController = {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => PlayView;
  readonly connect: () => () => void;
  readonly start: (settings: PlaySettings, start: Chess) => void;
  readonly move: (move: NormalMove) => void;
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
  readonly search: number;
  readonly startedAt: number;
  cancelPacing: (() => void) | undefined;
};

export function createPlayController(deps: PlayDependencies): PlayController {
  const listeners = new Set<() => void>();
  let view: PlayView = {
    game: undefined,
    now: deps.now(),
    engine: "loading",
    record: deps.loadRecord(),
    announcement: "",
    drawDeclined: false,
  };
  let engine: Engine | undefined;
  let searches = 0;
  let reply: StoneReply | undefined;

  function update(changes: Partial<PlayView>) {
    view = { ...view, ...changes };
    listeners.forEach((listener) => listener());
  }

  function recorded(game: PlayGame, end: GameEnd): PlayRecord {
    const record = withOutcome(view.record, game.settings.level, outcomeFor(end.winner, playerColor(game)));
    deps.saveRecord(record);
    return record;
  }

  function abandonSearch() {
    const abandoned = reply;
    reply = undefined;
    if (abandoned === undefined) {
      return;
    }
    if (abandoned.cancelPacing === undefined) {
      engine?.restart();
      return;
    }
    abandoned.cancelPacing();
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
    if (!isStoneTurn(next, lineOf(next))) {
      abandonSearch();
    }
    update({ game: next, now, record, announcement: announcement.join(" "), drawDeclined });
    requestStoneMove(next);
  }

  function playStone(game: PlayGame, line: Line, move: NormalMove, score: Score | undefined) {
    const now = deps.now();
    commit(playStoneMove(game, move, score, now), now, {
      spoken: playContent.game.stonePlayed(makeSan(line.current, move)),
    });
  }

  function replyTiming(game: PlayGame, current: StoneReply, now: number): ReplyTiming {
    const stoneColor = game.settings.stoneColor;
    return {
      searchMs: now - current.startedAt,
      stoneRemainingMs: game.clock === undefined ? undefined : remainingMs(game.clock, stoneColor, now),
      topUpOnly: game.clock !== undefined && levelStrengths[game.settings.level].kind === "full",
    };
  }

  function pace(current: StoneReply, move: NormalMove, score: Score | undefined) {
    const game = view.game;
    const line = game === undefined ? undefined : lineOf(game);
    if (game === undefined || line === undefined || !isStoneTurn(game, line) || !line.current.isLegal(move)) {
      reply = undefined;
      update({ engine: "failed" });
      return;
    }
    const lastMove = nodesAlong(game.tree, game.path).at(-1)?.move;
    const facts = {
      legalMoves: legalMoveCount(line.current),
      recapture: isRecapture(line, lastMove, move),
      scoreGapCp: undefined,
    };
    const delay = replyDelayMs(facts, replyTiming(game, current, deps.now()), deps.random());
    current.cancelPacing = deps.after(delay, () => {
      if (reply === current && view.game !== undefined) {
        reply = undefined;
        playStone(view.game, lineOf(view.game), move, score);
      }
    });
  }

  function receive(outcome: SearchOutcome, search: number) {
    const current = reply;
    if (current === undefined || current.search !== search) {
      return;
    }
    switch (outcome.kind) {
      case "move":
        pace(current, outcome.move, outcome.score);
        return;
      case "failed":
        reply = undefined;
        update({ engine: "failed" });
        return;
      case "cancelled":
        reply = undefined;
        return;
    }
  }

  function requestStoneMove(game: PlayGame) {
    if (engine === undefined || reply !== undefined || !isStoneTurn(game, lineOf(game))) {
      return;
    }
    searches += 1;
    const search = searches;
    const startedAt = deps.now();
    reply = { search, startedAt, cancelPacing: undefined };
    const moves = nodesAlong(game.tree, game.path).map((node) => node.move);
    engine
      .search({
        position: positionCommand(startFen(game), moves),
        go: goCommand(levelStrengths[game.settings.level], game.clock, startedAt),
        rootTurn: game.settings.stoneColor,
      })
      .then((outcome) => receive(outcome, search));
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

  function restartFailedEngine() {
    if (view.engine === "failed") {
      engine?.restart();
      update({ engine: "ready" });
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    view: () => view,
    connect() {
      const connected = deps.connectEngine((status) => update({ engine: status }));
      engine = connected;
      const stopTicking = deps.every(tickMs, tick);
      if (view.game !== undefined) {
        requestStoneMove(view.game);
      }
      return () => {
        stopTicking();
        reply?.cancelPacing?.();
        reply = undefined;
        connected.dispose();
        engine = undefined;
      };
    },
    start(settings, start) {
      abandonSearch();
      restartFailedEngine();
      engine?.newGame();
      const now = deps.now();
      commit(newGame(settings, start, now), now);
    },
    move(move) {
      withGame((game, now) => {
        if (isPlayerTurn(game, lineOf(game))) {
          commit(playPlayerMove(game, move, now), now);
        }
      });
    },
    takeBack() {
      withGame((game, now) => commit(takeBack(game, now), now));
    },
    offerDraw() {
      withGame((game, now) => {
        const answered = offerDraw(game, now);
        commit(answered, now, { drawDeclined: answered.end === undefined });
      });
    },
    resign() {
      withGame((game, now) => commit(resign(game, now), now));
    },
    leave() {
      abandonSearch();
      update({ game: undefined, announcement: "", drawDeclined: false });
    },
    setVisible(visible) {
      withGame((game, now) => commit(visible ? resume(game, now) : pause(game, now), now));
    },
  };
}
