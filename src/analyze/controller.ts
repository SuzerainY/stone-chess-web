import { Chess } from "chessops/chess";
import { makeFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import type { NormalMove } from "chessops/types";

import type { Engine, SearchOutcome } from "@/engine/engine";
import { firstRank, positionCommand, type SearchLine } from "@/engine/uci";
import type { ImportedGame } from "@/game/import";
import type { PgnHeaders } from "@/game/pgn";
import { extend, replay, ruleEnd, type Line, type RuleEnd } from "@/game/rules";
import {
  addMove,
  analysisAt,
  deleteVariation,
  emptyTree,
  isMainLine,
  keepDeepest,
  markSearched,
  nodesAlong,
  type Analysis,
  type MoveTree,
  type Path,
  type PlaceInTree,
  type TraceEntry,
} from "@/game/tree";

import { isProvenMate } from "./mate";

export type SearchStatus = "settling" | "searching" | "ended" | "stopped" | "paused" | "finished" | "failed";

export type AnalyzedGame = Pick<ImportedGame, "tree" | "headers" | "playedPlies">;

export type AnalysisView = {
  readonly tree: MoveTree;
  readonly headers: PgnHeaders;
  readonly playedPlies: number;
  readonly path: Path;
  readonly position: Chess;
  readonly end: RuleEnd | undefined;
  readonly result: Analysis | undefined;
  readonly previous: Analysis | undefined;
  readonly status: SearchStatus;
  readonly searchDepth: number | undefined;
  readonly canGoDeeper: boolean;
};

export type AnalysisDependencies = {
  readonly searchMs: number;
  readonly connectEngine: (onFailure: () => void) => Engine;
  readonly after: (ms: number, task: () => void) => () => void;
  readonly nextFrame: (task: () => void) => () => void;
};

export type AnalysisController = {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => AnalysisView;
  readonly connect: () => () => void;
  readonly load: (game: AnalyzedGame) => void;
  readonly goTo: (path: Path) => void;
  readonly back: () => void;
  readonly forward: () => void;
  readonly play: (moves: readonly NormalMove[]) => void;
  readonly deleteVariation: () => void;
  readonly stop: () => void;
  readonly goDeeper: () => void;
  readonly retry: () => void;
  readonly setVisible: (visible: boolean) => void;
};

export const settleMs = 150;

type Search = { readonly path: Path; trace: readonly TraceEntry[] };

type Place = Pick<AnalysisView, "tree" | "path" | "position" | "end" | "result" | "previous">;

export function newGame(start: Chess = Chess.default()): AnalyzedGame {
  return { tree: emptyTree(start), headers: [], playedPlies: 0 };
}

function movesAlong(tree: MoveTree, path: Path): readonly NormalMove[] {
  return nodesAlong(tree, path).map(({ move }) => move);
}

function resultsAt(tree: MoveTree, path: Path): Pick<Place, "tree" | "result" | "previous"> {
  return {
    tree,
    result: analysisAt(tree, path),
    previous: path.length === 0 ? undefined : analysisAt(tree, path.slice(0, -1)),
  };
}

function placeAt({ tree, path }: PlaceInTree): Place {
  const line = replay(tree.start, movesAlong(tree, path));
  return { ...resultsAt(tree, path), path, position: line.current, end: ruleEnd(line) };
}

function withMoves(from: PlaceInTree, position: Chess, moves: readonly NormalMove[]): PlaceInTree {
  let place = from;
  let line: Line = { positions: [position], current: position };
  for (const move of moves) {
    if (!line.current.isLegal(move)) {
      break;
    }
    place = addMove(place.tree, place.path, move, makeSan(line.current, move));
    line = extend(line, move);
  }
  return place;
}

function samePath(one: Path, other: Path): boolean {
  return one.length === other.length && one.every((index, at) => index === other[at]);
}

function isRunning(status: SearchStatus): boolean {
  return status === "settling" || status === "searching";
}

function hasProvenMate({ position, result }: Pick<Place, "position" | "result">): boolean {
  return result !== undefined && isProvenMate(position, result);
}

function canGoDeeper(view: AnalysisView): boolean {
  const resting = view.status === "ended" || view.status === "stopped" || view.status === "paused";
  return resting && !hasProvenMate(view);
}

export function createAnalysisController(deps: AnalysisDependencies): AnalysisController {
  const listeners = new Set<() => void>();
  let latest: AnalysisView = {
    ...newGame(),
    ...placeAt({ tree: newGame().tree, path: [] }),
    status: "paused",
    searchDepth: undefined,
    canGoDeeper: false,
  };
  let shown = latest;
  let engine: Engine | undefined;
  let search: Search | undefined;
  let cancelTimer: (() => void) | undefined;
  let cancelFrame: (() => void) | undefined;
  let visible = true;
  let stopHolds = false;
  let firstSearchDue = true;

  function change(changes: Partial<AnalysisView>) {
    const next = { ...latest, ...changes };
    latest = { ...next, canGoDeeper: canGoDeeper(next) };
  }

  function publish(changes: Partial<AnalysisView>) {
    cancelFrame?.();
    cancelFrame = undefined;
    change(changes);
    shown = latest;
    listeners.forEach((listener) => listener());
  }

  function publishNextFrame(changes: Partial<AnalysisView>) {
    change(changes);
    cancelFrame ??= deps.nextFrame(() => publish({}));
  }

  function clearTimer() {
    cancelTimer?.();
    cancelTimer = undefined;
  }

  function startTimer(ms: number, task: () => void) {
    clearTimer();
    cancelTimer = deps.after(ms, task);
  }

  function halt() {
    clearTimer();
    engine?.stop();
  }

  function abandonSearch() {
    search = undefined;
    halt();
  }

  function endSearch(status: SearchStatus) {
    halt();
    publish({ status });
  }

  function completeSearch() {
    const { tree, path } = latest;
    change(resultsAt(markSearched(tree, path, deps.searchMs), path));
    endSearch("ended");
  }

  function fail() {
    abandonSearch();
    publish({ status: "failed" });
  }

  function readLine(current: Search, line: SearchLine) {
    const move = line.moves[0];
    if (line.rank !== firstRank || move === undefined) {
      return;
    }
    const { depth, nodes, score, moves } = line;
    if (latest.status === "searching" && current.trace.length === 0) {
      startTimer(deps.searchMs, completeSearch);
    }
    current.trace = [...current.trace.filter((entry) => entry.depth < depth), { depth, nodes, score, move }];
    const tree = keepDeepest(latest.tree, current.path, { depth, nodes, score, moves, trace: current.trace });
    publishNextFrame({ ...resultsAt(tree, current.path), searchDepth: depth });
    if (latest.status === "searching" && hasProvenMate(latest)) {
      completeSearch();
    }
  }

  function readOutcome(outcome: SearchOutcome) {
    search = undefined;
    if (outcome.kind === "failed") {
      fail();
      return;
    }
    if (latest.status === "searching") {
      completeSearch();
    }
  }

  function startSearch() {
    const { tree, path, position } = latest;
    const current: Search = { path, trace: [] };
    firstSearchDue = false;
    clearTimer();
    search = current;
    engine
      ?.search(
        {
          position: positionCommand(makeFen(tree.start.toSetup()), movesAlong(tree, path)),
          go: "go infinite",
          rootTurn: position.turn,
        },
        (line) => search === current && readLine(current, line),
      )
      .then((outcome) => search === current && readOutcome(outcome));
    publish({ status: "searching", searchDepth: undefined });
  }

  function isSearched(place: Place): boolean {
    return (place.result?.searchedMs ?? 0) >= deps.searchMs || hasProvenMate(place);
  }

  function statusOnArrival(place: Place): SearchStatus {
    if (latest.status === "failed") {
      return "failed";
    }
    if (place.end !== undefined) {
      return "finished";
    }
    if (isSearched(place)) {
      return "ended";
    }
    if (stopHolds) {
      return "stopped";
    }
    return visible && engine !== undefined ? "settling" : "paused";
  }

  function arrive(changes: Partial<AnalysisView> & Place) {
    abandonSearch();
    const status = statusOnArrival(changes);
    if (status === "settling") {
      startTimer(settleMs, startSearch);
    }
    publish({ ...changes, status, searchDepth: undefined });
  }

  function startFirstSearch() {
    if (firstSearchDue && latest.status === "paused") {
      arrive(placeAt(latest));
    }
  }

  function goTo(path: Path) {
    if (!samePath(path, latest.path)) {
      arrive(placeAt({ tree: latest.tree, path }));
    }
  }

  function connectEngine() {
    const connected = deps.connectEngine(() => engine === connected && fail());
    engine = connected;
  }

  function disconnect() {
    abandonSearch();
    engine?.dispose();
    engine = undefined;
    publish({ status: "paused" });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    view: () => shown,
    connect() {
      connectEngine();
      arrive(placeAt(latest));
      return disconnect;
    },
    load({ tree, headers, playedPlies }) {
      firstSearchDue = true;
      engine?.newGame();
      arrive({ ...placeAt({ tree, path: [] }), headers, playedPlies });
    },
    goTo,
    back: () => goTo(latest.path.slice(0, -1)),
    forward() {
      const children = nodesAlong(latest.tree, latest.path).at(-1)?.children ?? latest.tree.children;
      if (children.length > 0) {
        goTo([...latest.path, 0]);
      }
    },
    play(moves) {
      const place = withMoves(latest, latest.position, moves);
      if (!samePath(place.path, latest.path)) {
        arrive(placeAt(place));
      }
    },
    deleteVariation() {
      if (!isMainLine(latest.path)) {
        arrive(placeAt(deleteVariation(latest.tree, latest.path)));
      }
    },
    stop() {
      if (isRunning(latest.status)) {
        stopHolds = true;
        endSearch("stopped");
      }
    },
    goDeeper() {
      if (latest.canGoDeeper) {
        stopHolds = false;
        startSearch();
      }
    },
    retry() {
      if (latest.status === "failed") {
        disconnect();
        connectEngine();
        arrive(placeAt(latest));
      }
    },
    setVisible(next) {
      visible = next;
      if (visible) {
        startFirstSearch();
      } else if (isRunning(latest.status)) {
        endSearch("paused");
      }
    },
  };
}
