import type { Chess } from "chessops/chess";
import { makeSan } from "chessops/san";
import type { ByColor, Color, NormalMove } from "chessops/types";

import { playContent } from "@/content/play";
import type { Engine, SearchOutcome } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";
import { legalMoveCount } from "@/game/moves";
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
import { endedCp, type ScoredMove } from "./horizon";
import { levelStrengths } from "./levels";
import {
  inOpening,
  pickOpeningMove,
  rootMoves,
  rootScoring,
  varietyFor,
  type RootMove,
  type RootScoring,
  type Variety,
} from "./opening-variety";
import { isRecapture, replyDelayMs, type ReplyTiming } from "./pacing";
import { seededRandom } from "./random";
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

type StoneChoice =
  | { readonly kind: "move"; readonly move: NormalMove }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

function outlives(job: EngineJob, next: PlayGame): boolean {
  switch (job.kind) {
    case "reply":
      return isStoneTurn(next, lineOf(next));
    case "drawCheck":
      return next.end === undefined && next.path === job.path;
  }
}

function movesOf(game: PlayGame): NormalMove[] {
  return nodesAlong(game.tree, game.path).map((node) => node.move);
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
    const stoneColor = game.settings.stoneColor;
    return {
      searchMs: now - current.startedAt,
      stoneRemainingMs: game.clock === undefined ? undefined : remainingMs(game.clock, stoneColor, now),
      topUpOnly: game.clock !== undefined && levelStrengths[game.settings.level].kind === "full",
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
    const lastMove = nodesAlong(game.tree, game.path).at(-1)?.move;
    const facts = {
      legalMoves: legalMoveCount(line.current),
      recapture: isRecapture(line, lastMove, move),
      scoreGapCp: undefined,
    };
    const delay = replyDelayMs(facts, replyTiming(game, current, deps.now()), random());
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
    const variety = varietyFor(levelStrengths[game.settings.level]);
    const choice: Promise<StoneChoice> = inOpening(lineOf(game).current, variety)
      ? chooseOpeningMove(engine, game, variety, current)
      : engine.search({
          position: positionCommand(startFen(game), movesOf(game)),
          go: goCommand(levelStrengths[game.settings.level], game.clock, startedAt),
          rootTurn: game.settings.stoneColor,
        });
    choice.then((outcome) => receive(outcome, search));
  }

  async function scoreRootMove(
    searcher: Engine,
    game: PlayGame,
    mover: Color,
    root: RootMove,
    variety: Variety,
    current: StoneReply,
  ): Promise<RootScoring> {
    const ended = endedCp(root.after, mover);
    if (ended !== undefined) {
      return { kind: "scored", cp: ended };
    }
    if (job !== current) {
      return { kind: "cancelled" };
    }
    const outcome = await searcher.search({
      position: positionCommand(startFen(game), [...movesOf(game), root.move]),
      go: variety.go,
      rootTurn: root.after.current.turn,
    });
    return rootScoring(outcome, mover);
  }

  async function chooseOpeningMove(
    searcher: Engine,
    game: PlayGame,
    variety: Variety,
    current: StoneReply,
  ): Promise<StoneChoice> {
    const line = lineOf(game);
    const scored: ScoredMove[] = [];
    for (const root of rootMoves(line)) {
      const scoring = await scoreRootMove(searcher, game, line.current.turn, root, variety, current);
      if (scoring.kind !== "scored") {
        return scoring;
      }
      scored.push({ move: root.move, cp: scoring.cp });
    }
    if (job !== current) {
      return { kind: "cancelled" };
    }
    const move = pickOpeningMove(scored, variety, random());
    return move === undefined ? { kind: "failed" } : { kind: "move", move };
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
        if (job?.kind === "reply") {
          job.cancelPacing?.();
        }
        job = undefined;
        connected.dispose();
        engine = undefined;
      };
    },
    start(settings, start) {
      abandonJob();
      random = seededRandom(deps.seed());
      restartFailedEngine();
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
