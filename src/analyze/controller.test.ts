import { INITIAL_FEN } from "chessops/fen";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { createEngine, type Engine, type LineListener, type SearchOutcome, type SearchRequest } from "@/engine/engine";
import { emptyModule, fakeStone, settleAll, workerPair, type FakeStone } from "@/engine/testdata/fake-stone";
import type { SearchLine } from "@/engine/uci";
import { hostStone } from "@/engine/worker-host";
import { importText } from "@/game/import";
import { legalMoveFromText, legalUciMoves } from "@/game/moves";
import { extend, type Line } from "@/game/rules";
import { nodesAlong } from "@/game/tree";

import {
  createAnalysisController,
  newGame,
  settleMs,
  type AnalysisController,
  type AnalysisView,
  type AnalyzedGame,
} from "./controller";

const searchMs = 20_000;

type Clock = {
  readonly after: (ms: number, task: () => void) => () => void;
  readonly pass: (ms: number) => void;
  readonly waiting: () => number;
};

function fakeClock(): Clock {
  const timers = new Map<number, { readonly at: number; readonly task: () => void }>();
  let now = 0;
  let ids = 0;
  return {
    after(ms, task) {
      const id = (ids += 1);
      timers.set(id, { at: now + ms, task });
      return () => timers.delete(id);
    },
    pass(ms) {
      const until = now + ms;
      const due = () => [...timers].filter(([, { at }]) => at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      for (let next = due(); next !== undefined; next = due()) {
        const [id, { at, task }] = next;
        timers.delete(id);
        now = at;
        task();
      }
      now = until;
    },
    waiting: () => timers.size,
  };
}

type FakeEngine = Engine & {
  readonly log: string[];
  readonly requests: SearchRequest[];
  readonly say: (line: SearchLine, search?: number) => void;
  readonly answer: (outcome?: SearchOutcome, search?: number) => Promise<void>;
  readonly fail: () => void;
};

const someMove = { from: 12, to: 28 };

function fakeEngine(onFailure: () => void): FakeEngine {
  const log: string[] = [];
  const requests: SearchRequest[] = [];
  const searches: { readonly onLine: LineListener | undefined; readonly resolve: (outcome: SearchOutcome) => void }[] = [];
  return {
    log,
    requests,
    search(request, onLine) {
      log.push("search");
      requests.push(request);
      return new Promise((resolve) => searches.push({ onLine, resolve }));
    },
    stop: () => log.push("stop"),
    newGame: () => log.push("newGame"),
    restart: () => log.push("restart"),
    dispose: () => log.push("dispose"),
    say: (line, search = searches.length - 1) => searches[search]?.onLine?.(line),
    async answer(outcome = { kind: "move", move: someMove, score: undefined }, search = searches.length - 1) {
      searches[search]?.resolve(outcome);
      await settleAll();
    },
    fail: onFailure,
  };
}

type Harness = {
  readonly controller: AnalysisController;
  readonly clock: Clock;
  readonly engines: readonly FakeEngine[];
  readonly engine: () => FakeEngine;
  readonly frame: () => void;
  readonly updates: () => number;
  readonly view: () => AnalysisView;
  readonly disconnect: () => void;
  readonly search: () => void;
};

function harness(game?: AnalyzedGame): Harness {
  const clock = fakeClock();
  const engines: FakeEngine[] = [];
  const frames = new Set<() => void>();
  let updates = 0;
  const controller = createAnalysisController({
    searchMs,
    connectEngine(onFailure) {
      const engine = fakeEngine(onFailure);
      engines.push(engine);
      return engine;
    },
    after: clock.after,
    nextFrame(task) {
      frames.add(task);
      return () => frames.delete(task);
    },
  });
  if (game !== undefined) {
    controller.load(game);
  }
  const disconnect = controller.connect();
  controller.subscribe(() => {
    updates += 1;
  });
  const engine = () => {
    const last = engines.at(-1);
    if (last === undefined) {
      throw new Error("no engine");
    }
    return last;
  };
  return {
    controller,
    clock,
    engines,
    engine,
    frame() {
      const due = [...frames];
      frames.clear();
      due.forEach((task) => task());
    },
    updates: () => updates,
    view: controller.view,
    disconnect,
    search: () => clock.pass(settleMs),
  };
}

function game(text: string): AnalyzedGame {
  const result = importText(text);
  if (result.kind === "error") {
    throw new Error(result.problem);
  }
  return result.game;
}

function play(controller: AnalysisController, ...sans: readonly string[]) {
  const { position } = controller.view();
  let line: Line = { positions: [position], current: position };
  const moves = sans.map((san) => {
    const move = legalMoveFromText(line.current, san);
    if (move === undefined) {
      throw new Error(`illegal move ${san}`);
    }
    line = extend(line, move);
    return move;
  });
  controller.play(moves);
}

function said(depth: number, cp = depth, rank = 1): SearchLine {
  return { depth, rank, nodes: depth * 100, score: { kind: "cp", cp }, moves: [someMove] };
}

function sanPath({ tree, path }: AnalysisView): string {
  return nodesAlong(tree, path)
    .map(({ san }) => san)
    .join(" ");
}

const startCommand = `position fen ${INITIAL_FEN} moves`;
const foolsMate = "1. f3 e5 2. g4 Qh4#";
const twoLines = "1. e4 e5 (1... c5 2. Nf3 d6) (1... e6 2. d4) 2. Nf3 Nc6 *";

describe("starting a search", () => {
  test("waits until the visitor has stayed for the settling time", () => {
    const { clock, engine, view } = harness();
    clock.pass(settleMs - 1);
    expect(view().status).toBe("settling");
    expect(engine().requests).toEqual([]);
    clock.pass(1);
    expect(view().status).toBe("searching");
    expect(engine().requests).toEqual([{ position: startCommand, go: "go infinite", rootTurn: "white" }]);
  });

  test("searches nothing while the visitor steps quickly, and then only the last position", () => {
    const { controller, clock, engine } = harness(game(twoLines));
    for (let step = 0; step < 3; step += 1) {
      controller.forward();
      clock.pass(settleMs - 1);
    }
    expect(engine().requests).toEqual([]);
    clock.pass(1);
    expect(engine().requests.map(({ position }) => position)).toEqual([`${startCommand} e2e4 e7e5 g1f3`]);
    expect(engine().requests[0]?.rootTurn).toBe("black");
  });

  test("sends the imported start and every move since, in a variation too", () => {
    const fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 12 40";
    const { controller, search, engine } = harness(game(`[FEN "${fen}"]\n\n40. Ke2 (40. O-O O-O-O) Ke7`));
    controller.goTo([1, 0]);
    search();
    expect(engine().requests.at(-1)?.position).toBe(`position fen ${fen} moves e1g1 e8c8`);
  });

  test("starts nothing when the visitor goes to the position already on the board", () => {
    const { controller, search, engine, updates } = harness();
    search();
    const before = updates();
    controller.goTo([]);
    controller.back();
    controller.forward();
    controller.play([]);
    expect(updates()).toBe(before);
    expect(engine().requests).toHaveLength(1);
  });
});

describe("ending a search", () => {
  test("stops after the search time, counted from Stone's first line and not from the download", () => {
    const { clock, search, engine, view } = harness();
    search();
    clock.pass(searchMs * 3);
    expect(view()).toMatchObject({ status: "searching", searchDepth: undefined });
    engine().say(said(1));
    clock.pass(searchMs / 2);
    engine().say(said(2));
    clock.pass(searchMs / 2 - 1);
    expect(view().status).toBe("searching");
    clock.pass(1);
    expect(view().status).toBe("ended");
    expect(engine().log.at(-1)).toBe("stop");
    expect(clock.waiting()).toBe(0);
  });

  test("ends when Stone ends it, and leaves no timer behind", async () => {
    const { clock, search, engine, view } = harness();
    search();
    engine().say(said(1));
    await engine().answer();
    expect(view()).toMatchObject({ status: "ended", result: { depth: 1 } });
    expect(clock.waiting()).toBe(0);
  });

  test("keeps a depth that arrives between the stop and Stone's answer", async () => {
    const { controller, search, engine, view, frame, clock } = harness();
    search();
    engine().say(said(1));
    controller.stop();
    engine().say(said(2));
    frame();
    expect(view()).toMatchObject({ status: "stopped", result: { depth: 2 } });
    await engine().answer();
    expect(view().status).toBe("stopped");
    expect(clock.waiting()).toBe(0);
  });

  test("sets no timer for a search stopped before Stone's first line", () => {
    const { controller, search, engine, clock } = harness();
    search();
    controller.stop();
    engine().say(said(1));
    expect(clock.waiting()).toBe(0);
  });

  test("ends early on a complete mate at its proven depth, and not before", () => {
    const { search, engine, view, clock } = harness(game("7k/8/5K2/8/8/8/8/6Q1 w - - 0 1"));
    search();
    const moves = legalUciMoves(view().position, ["f6f7", "h8h7", "g1h1"]) ?? [];
    const mate = (depth: number): SearchLine => ({
      depth,
      rank: 1,
      nodes: depth,
      score: { kind: "mate", moves: 2 },
      moves,
    });
    engine().say(mate(10));
    expect(view().status).toBe("searching");
    engine().say(mate(11));
    expect(view()).toMatchObject({ status: "ended", result: { depth: 11 } });
    expect(engine().log.at(-1)).toBe("stop");
    expect(clock.waiting()).toBe(0);
  });
});

describe("the result shown", () => {
  test("has the trace of every depth, and the previous position's result beside it", () => {
    const { controller, search, engine, view } = harness();
    search();
    [1, 2].forEach((depth) => engine().say(said(depth)));
    play(controller, "e4");
    expect(view()).toMatchObject({ result: undefined, previous: { depth: 2, score: { cp: 2 } } });
    search();
    [1, 2, 3].forEach((depth) => engine().say(said(depth, -depth)));
    controller.stop();
    expect(view()).toMatchObject({ result: { depth: 3, score: { cp: -3 } }, previous: { depth: 2 } });
    expect(view().result?.trace.map(({ depth, nodes, score }) => [depth, nodes, score])).toEqual([
      [1, 100, { kind: "cp", cp: -1 }],
      [2, 200, { kind: "cp", cp: -2 }],
      [3, 300, { kind: "cp", cp: -3 }],
    ]);
    expect(view().result?.trace.map(({ move }) => makeUci(move))).toEqual(["e2e4", "e2e4", "e2e4"]);
  });

  test("returns at once with its trace, and stays until a new search passes its depth", () => {
    const { controller, search, engine, view, frame } = harness();
    search();
    [1, 2, 3].forEach((depth) => engine().say(said(depth, 50)));
    play(controller, "e4");
    controller.back();
    expect(view()).toMatchObject({ status: "settling", result: { depth: 3, trace: { length: 3 } } });
    search();
    [1, 2, 3].forEach((depth) => engine().say(said(depth, 70)));
    frame();
    expect(view()).toMatchObject({ searchDepth: 3, result: { depth: 3, score: { cp: 50 } } });
    engine().say(said(4, 70));
    frame();
    expect(view().result).toMatchObject({ depth: 4, score: { cp: 70 } });
    expect(view().result?.trace.map(({ score }) => score)).toEqual(Array(4).fill({ kind: "cp", cp: 70 }));
  });

  test("counts a repeated depth once in the trace", () => {
    const { controller, search, engine, view } = harness();
    search();
    [1, 2, 2, 3].forEach((depth) => engine().say(said(depth)));
    controller.stop();
    expect(view().result?.trace.map(({ depth }) => depth)).toEqual([1, 2, 3]);
  });

  test("comes from the first line only", () => {
    const { controller, search, engine, view } = harness();
    search();
    engine().say(said(2, 30));
    engine().say(said(3, 10, 2));
    controller.stop();
    expect(view().result).toMatchObject({ depth: 2, score: { cp: 30 } });
  });

  test("never comes from another position's search, whatever arrives late", async () => {
    const { controller, search, engine, view, frame } = harness();
    search();
    engine().say(said(1));
    play(controller, "e4");
    engine().say(said(9, 900), 0);
    await engine().answer(undefined, 0);
    frame();
    expect(view()).toMatchObject({ status: "settling", result: undefined, previous: { depth: 1 } });
    search();
    engine().say(said(9, 900), 0);
    await engine().answer({ kind: "failed" }, 0);
    frame();
    expect(view()).toMatchObject({ status: "searching", result: undefined, searchDepth: undefined });
  });
});

describe("updates", () => {
  test("come once a frame, however many depths arrive", () => {
    const { search, engine, view, frame, updates } = harness();
    search();
    const before = updates();
    const shown = view();
    [1, 2, 3, 4].forEach((depth) => engine().say(said(depth)));
    expect(updates()).toBe(before);
    expect(view()).toBe(shown);
    frame();
    expect(updates()).toBe(before + 1);
    expect(view().result?.depth).toBe(4);
    frame();
    expect(updates()).toBe(before + 1);
  });

  test("don't wait for the frame when the visitor acts, and lose nothing", () => {
    const { controller, search, engine, view, frame, updates } = harness();
    search();
    engine().say(said(5));
    controller.stop();
    expect(view()).toMatchObject({ status: "stopped", result: { depth: 5 } });
    const before = updates();
    frame();
    expect(updates()).toBe(before);
  });

  test("let a listener move on as a search starts, and leave that search behind", () => {
    const { controller, search, engine, view } = harness();
    const leave = controller.subscribe(() => {
      if (view().status === "searching") {
        leave();
        play(controller, "e4");
      }
    });
    search();
    expect(view().status).toBe("settling");
    expect(engine().log.slice(-2)).toEqual(["search", "stop"]);
  });

  test("stop for a listener that has unsubscribed", () => {
    const { controller } = harness();
    let heard = 0;
    const leave = controller.subscribe(() => {
      heard += 1;
    });
    play(controller, "e4");
    leave();
    play(controller, "e5");
    expect(heard).toBe(1);
  });
});

describe("Stop and Go deeper", () => {
  test("stopping holds across positions, a hidden tab and an import, until Go deeper", () => {
    const { controller, search, clock, engine, view } = harness(game(twoLines));
    search();
    engine().say(said(1));
    controller.stop();
    controller.forward();
    controller.setVisible(false);
    controller.setVisible(true);
    controller.forward();
    controller.load(game("1. d4 d5"));
    controller.forward();
    clock.pass(searchMs);
    expect(view().status).toBe("stopped");
    expect(engine().requests).toHaveLength(1);
    controller.goDeeper();
    expect(view().status).toBe("searching");
    controller.forward();
    search();
    expect(engine().requests.map(({ position }) => position).slice(1)).toEqual([
      `${startCommand} d2d4`,
      `${startCommand} d2d4 d7d5`,
    ]);
  });

  test("stopping while the position settles starts nothing", () => {
    const { controller, clock, engine, view } = harness();
    controller.stop();
    clock.pass(searchMs);
    expect(view().status).toBe("stopped");
    expect(engine().requests).toEqual([]);
  });

  test("going deeper searches the same position for the same time again", () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    engine().say(said(8));
    clock.pass(searchMs);
    controller.goDeeper();
    expect(view()).toMatchObject({ status: "searching", result: { depth: 8 }, searchDepth: undefined });
    expect(engine().requests).toHaveLength(2);
    engine().say(said(1));
    clock.pass(searchMs - 1);
    expect(view().status).toBe("searching");
    clock.pass(1);
    expect(view().status).toBe("ended");
  });

  test("do nothing when there is nothing to stop, or a search already runs", () => {
    const { controller, search, engine, view, clock } = harness();
    search();
    controller.goDeeper();
    expect(engine().requests).toHaveLength(1);
    engine().say(said(1));
    clock.pass(searchMs);
    controller.stop();
    expect(view().status).toBe("ended");
    play(controller, "e4");
    expect(view().status).toBe("settling");
  });
});

describe("a position already searched", () => {
  function searchedFully(): Harness {
    const page = harness();
    page.search();
    page.engine().say(said(8));
    page.clock.pass(searchMs);
    return page;
  }

  test("shows its result as ended on return, and is searched again only by Go deeper", () => {
    const { controller, clock, engine, view } = searchedFully();
    play(controller, "e4");
    controller.back();
    clock.pass(searchMs);
    expect(view()).toMatchObject({ status: "ended", canGoDeeper: true, result: { depth: 8 } });
    expect(engine().requests).toHaveLength(1);
    controller.goDeeper();
    expect(engine().requests).toHaveLength(2);
  });

  test("counts as searched when Stone ended the search itself", async () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    engine().say(said(8));
    await engine().answer();
    play(controller, "e4");
    controller.back();
    clock.pass(searchMs);
    expect(view().status).toBe("ended");
  });

  test("stays searched after a second search is cut short, even a deeper one", () => {
    const { controller, search, engine, view } = searchedFully();
    controller.goDeeper();
    engine().say(said(9));
    play(controller, "e4");
    controller.back();
    search();
    expect(view()).toMatchObject({ status: "ended", result: { depth: 9 } });
  });

  test("counts as searched when the full search was shallower than one cut short before it", () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    engine().say(said(9));
    controller.stop();
    controller.goDeeper();
    engine().say(said(8));
    clock.pass(searchMs);
    expect(view()).toMatchObject({ status: "ended", result: { depth: 9 } });
    play(controller, "e4");
    controller.back();
    expect(view().status).toBe("ended");
  });

  test.each([
    ["moving on", ({ controller }: Harness) => play(controller, "e4")],
    ["Stop", ({ controller }: Harness) => controller.stop()],
    ["a hidden tab", ({ controller }: Harness) => controller.setVisible(false)],
    ["a failure", ({ engine }: Harness) => engine().fail()],
  ])("is not one whose search was cut short by %s", async (_, cut) => {
    const page = harness();
    page.search();
    page.engine().say(said(8));
    page.clock.pass(searchMs - 1);
    cut(page);
    await page.engine().answer();
    page.controller.goTo([]);
    page.controller.retry();
    page.controller.setVisible(true);
    page.controller.goDeeper();
    play(page.controller, "d4");
    page.controller.goTo([]);
    page.search();
    expect(page.view()).toMatchObject({ status: "searching", result: { depth: 8, searchedMs: 0 } });
  });

  test("is not one of a game loaded later, nor the next position", () => {
    const { controller, search, clock, view } = searchedFully();
    play(controller, "e4");
    expect(view()).toMatchObject({ status: "settling", previous: { searchedMs: searchMs } });
    controller.load(game(twoLines));
    clock.pass(searchMs);
    expect(view()).toMatchObject({ status: "searching", result: undefined });
    controller.forward();
    search();
    expect(view().status).toBe("searching");
  });
});

describe("a proven mate", () => {
  const mateInTwo = "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1";

  function mateLine(page: Harness, depth: number, plies = 3): SearchLine {
    const moves = legalUciMoves(page.view().position, ["f6f7", "h8h7", "g1h1"]) ?? [];
    return { depth, rank: 1, nodes: depth, score: { kind: "mate", moves: 2 }, moves: moves.slice(0, plies) };
  }

  test("is not searched again or deeper", () => {
    const page = harness(game(mateInTwo));
    const { controller, search, clock, engine, view } = page;
    search();
    engine().say(mateLine(page, 11));
    expect(view()).toMatchObject({ status: "ended", canGoDeeper: false });
    controller.goDeeper();
    play(controller, "Kf7");
    controller.back();
    clock.pass(searchMs);
    expect(view()).toMatchObject({ status: "ended", canGoDeeper: false });
    expect(engine().requests).toHaveLength(1);
  });

  test("is not searched again when its proof arrived after Stop", () => {
    const page = harness(game(mateInTwo));
    const { controller, search, engine, view } = page;
    search();
    controller.stop();
    engine().say(mateLine(page, 11));
    play(controller, "Kf7");
    controller.goDeeper();
    controller.back();
    expect(view()).toMatchObject({ status: "ended", canGoDeeper: false });
  });

  test("ends the search only once it is the result shown", () => {
    const page = harness(game(mateInTwo));
    const { controller, search, engine, view } = page;
    search();
    engine().say(mateLine(page, 14, 2));
    controller.stop();
    expect(view()).toMatchObject({ status: "stopped", canGoDeeper: true });
    controller.goDeeper();
    engine().say(mateLine(page, 13));
    engine().say(mateLine(page, 14));
    expect(view().status).toBe("searching");
    engine().say(mateLine(page, 15));
    expect(view()).toMatchObject({ status: "ended", canGoDeeper: false, result: { depth: 15, moves: { length: 3 } } });
  });
});

describe("going deeper", () => {
  test("is offered at rest only, and never at a finished position or after a failure", () => {
    const { controller, search, engine, view, clock } = harness(game(foolsMate));
    expect(view().canGoDeeper).toBe(false);
    search();
    expect(view().canGoDeeper).toBe(false);
    engine().say(said(1));
    clock.pass(searchMs);
    expect(view().canGoDeeper).toBe(true);
    controller.goTo([0, 0, 0, 0]);
    expect(view()).toMatchObject({ status: "finished", canGoDeeper: false });
    controller.back();
    engine().fail();
    expect(view()).toMatchObject({ status: "failed", canGoDeeper: false });
  });
});

describe("a hidden tab", () => {
  test("stops the search, and nothing resumes on return until the visitor goes elsewhere", () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    engine().say(said(3));
    controller.setVisible(false);
    expect(view()).toMatchObject({ status: "paused", result: { depth: 3 } });
    expect(engine().log.at(-1)).toBe("stop");
    controller.setVisible(true);
    clock.pass(searchMs);
    expect(view().status).toBe("paused");
    expect(engine().requests).toHaveLength(1);
    play(controller, "e4");
    search();
    expect(view().status).toBe("searching");
  });

  test("cancels a search about to start, which Go deeper then starts", () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    play(controller, "e4");
    controller.setVisible(false);
    controller.setVisible(true);
    clock.pass(searchMs);
    expect(view()).toMatchObject({ status: "paused", canGoDeeper: true });
    expect(engine().requests).toHaveLength(1);
    controller.goDeeper();
    expect(view().status).toBe("searching");
  });

  test("starts the first search of a game opened in it once it is shown, and only the first", () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    controller.setVisible(false);
    controller.load(game(twoLines));
    clock.pass(searchMs);
    expect(view().status).toBe("paused");
    expect(engine().requests).toHaveLength(1);
    controller.setVisible(true);
    expect(view().status).toBe("settling");
    search();
    expect(engine().requests).toHaveLength(2);
    controller.setVisible(false);
    controller.setVisible(true);
    clock.pass(searchMs);
    expect(view().status).toBe("paused");
    expect(engine().requests).toHaveLength(2);
  });

  test("starts the first search once shown when the page itself opened in it", () => {
    const { controller, search, view } = harness();
    controller.setVisible(false);
    search();
    expect(view().status).toBe("paused");
    controller.setVisible(true);
    search();
    expect(view().status).toBe("searching");
  });

  test("starts nothing once shown if Stop still holds, or a position settles already", () => {
    const { controller, clock, engine, view } = harness();
    clock.pass(settleMs - 1);
    controller.setVisible(true);
    clock.pass(1);
    expect(view().status).toBe("searching");
    controller.stop();
    controller.setVisible(false);
    controller.load(game(twoLines));
    controller.setVisible(true);
    clock.pass(searchMs);
    expect(view().status).toBe("stopped");
    expect(engine().requests).toHaveLength(1);
  });

  test("leaves an ended search ended", () => {
    const { controller, search, clock, engine, view } = harness();
    search();
    engine().say(said(1));
    clock.pass(searchMs);
    controller.setVisible(false);
    expect(view().status).toBe("ended");
  });
});

describe("a finished position", () => {
  const shuffle = "Nf3 Nf6 Ng1 Ng8 ";
  test.each([
    ["checkmate", foolsMate, { reason: "checkmate", winner: "black" }],
    ["stalemate", '[FEN "7k/8/6K1/8/8/8/8/5Q2 w - - 0 1"]\n\n1. Qf7', { reason: "stalemate" }],
    ["bare kings", '[FEN "7k/8/8/8/8/8/6p1/6K1 w - - 0 1"]\n\n1. Kxg2', { reason: "insufficientMaterial" }],
    ["the 50-move rule", '[FEN "7k/8/8/8/8/8/8/R5K1 w - - 99 80"]\n\n80. Ra2', { reason: "fiftyMoves" }],
    ["threefold repetition", shuffle.repeat(2), { reason: "threefold" }],
  ])("is not searched, even when asked: %s", (_, text, end) => {
    const { controller, clock, engine, view } = harness(game(text));
    while (view().path.length < nodeCount(view())) {
      controller.forward();
    }
    clock.pass(searchMs);
    controller.goDeeper();
    controller.stop();
    expect(view()).toMatchObject({ status: "finished", end });
    expect(engine().requests).toEqual([]);
    controller.back();
    clock.pass(settleMs);
    expect(view()).toMatchObject({ status: "searching", end: undefined });
  });

  test("lets a checkmate on the hundredth ply stand, and searches on past a repetition", () => {
    const mate = harness(game('[FEN "7k/8/6K1/8/8/8/8/R7 w - - 99 80"]\n\n80. Ra8#'));
    mate.controller.forward();
    expect(mate.view().end).toEqual({ reason: "checkmate", winner: "white" });
    const repeated = harness(game(`${shuffle.repeat(2)} e4`));
    repeated.controller.goTo(Array(9).fill(0));
    repeated.search();
    expect(repeated.view()).toMatchObject({ status: "searching", end: undefined });
  });
});

function nodeCount({ tree }: AnalysisView): number {
  return nodesAlong(tree, Array(100).fill(0)).length;
}

describe("moving in the tree", () => {
  test("loads a game at its start with its headers and plies, and clears the hash before searching it", () => {
    const { controller, search, engine, view } = harness();
    search();
    controller.load(game(`[White "Stone"]\n\n${twoLines}`));
    search();
    expect(view()).toMatchObject({ path: [], headers: [["White", "Stone"]], playedPlies: 4, result: undefined });
    expect(engine().log.filter((entry) => entry !== "stop")).toEqual(["search", "newGame", "search"]);
  });

  test("keeps the hash between positions, and clears it for a new game", () => {
    const { controller, search, engine, view } = harness();
    play(controller, "e4");
    search();
    expect(engine().log).not.toContain("newGame");
    controller.load(newGame());
    expect(view()).toMatchObject({ path: [], tree: { children: [] }, playedPlies: 0 });
    expect(engine().log).toContain("newGame");
  });

  test("plays a whole line at once, following moves already there", () => {
    const { controller, view, search, engine } = harness(game("1. e4 e5"));
    play(controller, "e4", "c5", "Nf3");
    expect(view().path).toEqual([0, 1, 0]);
    expect(sanPath(view())).toBe("e4 c5 Nf3");
    search();
    expect(engine().requests).toHaveLength(1);
    controller.goTo([]);
    play(controller, "e4", "e5");
    expect(view().path).toEqual([0, 0]);
  });

  test("plays a line only as far as it is legal", () => {
    const { controller, view } = harness();
    controller.play([someMove, someMove]);
    expect(sanPath(view())).toBe("e4");
  });

  test("steps back to the start and forward along the first move", () => {
    const { controller, view } = harness(game(twoLines));
    controller.goTo([0, 1, 0]);
    controller.forward();
    expect(sanPath(view())).toBe("e4 c5 Nf3 d6");
    controller.forward();
    expect(view().path).toEqual([0, 1, 0, 0]);
    [1, 2, 3, 4, 5].forEach(() => controller.back());
    expect(view().path).toEqual([]);
  });

  test("deletes the variation, and gives none of its search to the line that takes its place", async () => {
    const { controller, search, engine, view, frame } = harness(game(twoLines));
    controller.goTo([0, 1]);
    search();
    engine().say(said(4));
    controller.deleteVariation();
    expect(sanPath(view())).toBe("e4");
    expect(engine().log.at(-1)).toBe("stop");
    engine().say(said(9), 0);
    await engine().answer(undefined, 0);
    frame();
    controller.goTo([0, 1]);
    expect(sanPath(view())).toBe("e4 e6");
    expect(view().result).toBeUndefined();
  });

  test("leaves the main line, and its search, when asked to delete it", () => {
    const { controller, search, view, engine } = harness(game(twoLines));
    controller.forward();
    search();
    const before = view();
    controller.deleteVariation();
    expect(view()).toBe(before);
    expect(engine().log.at(-1)).toBe("search");
  });
});

describe("when Stone fails", () => {
  test("says so, keeps the results, and starts nothing until a retry on a new engine", async () => {
    const { controller, search, clock, engine, engines, view } = harness();
    search();
    engine().say(said(3));
    engine().fail();
    await engine().answer({ kind: "failed" });
    expect(view()).toMatchObject({ status: "failed", result: { depth: 3 } });
    expect(clock.waiting()).toBe(0);
    controller.goDeeper();
    controller.stop();
    play(controller, "e4");
    clock.pass(searchMs);
    expect(view()).toMatchObject({ status: "failed", previous: { depth: 3 } });
    expect(engine().requests).toHaveLength(1);
    controller.retry();
    expect(engines).toHaveLength(2);
    expect(engines[0]?.log.at(-1)).toBe("dispose");
    search();
    expect(view().status).toBe("searching");
    expect(engine().requests.map(({ position }) => position)).toEqual([`${startCommand} e2e4`]);
  });

  test("fails on a search that ends without a move", async () => {
    const { search, engine, view } = harness();
    search();
    await engine().answer({ kind: "failed" });
    expect(view().status).toBe("failed");
  });

  test("hears nothing from the engine it replaced, and retries only after a failure", () => {
    const { controller, engines, view } = harness();
    controller.retry();
    expect(engines).toHaveLength(1);
    engines[0]?.fail();
    controller.retry();
    engines[0]?.fail();
    expect(view().status).toBe("settling");
  });

  test("still holds an earlier Stop after a retry", () => {
    const { controller, clock, engine, view } = harness();
    controller.stop();
    engine().fail();
    controller.retry();
    clock.pass(searchMs);
    expect(view().status).toBe("stopped");
    expect(engine().requests).toEqual([]);
  });
});

describe("joining and leaving the page", () => {
  test("starts no search before Stone is connected", () => {
    const clock = fakeClock();
    const connectEngine = () => fakeEngine(() => undefined);
    const controller = createAnalysisController({ searchMs, connectEngine, after: clock.after, nextFrame: clock.after.bind(null, 0) });
    controller.load(game(twoLines));
    expect(controller.view().status).toBe("paused");
    expect(clock.waiting()).toBe(0);
    controller.connect();
    expect(controller.view()).toMatchObject({ status: "settling", playedPlies: 4 });
  });

  test("disposes of Stone and every timer, and a return starts again with the results kept", () => {
    const { controller, search, clock, engine, engines, view, disconnect } = harness();
    search();
    engine().say(said(2));
    disconnect();
    expect(engine().log.at(-1)).toBe("dispose");
    expect(clock.waiting()).toBe(0);
    engine().say(said(9));
    engine().fail();
    expect(view()).toMatchObject({ status: "paused", result: { depth: 2 } });
    controller.connect();
    search();
    expect(engines).toHaveLength(2);
    expect(view()).toMatchObject({ status: "searching", result: { depth: 2 } });
  });
});

describe("with the real engine client and a fake worker", () => {
  async function connected() {
    const clock = fakeClock();
    const stones: FakeStone[] = [];
    const controller = createAnalysisController({
      searchMs,
      connectEngine: (onFailure) =>
        createEngine({
          module: Promise.resolve(emptyModule),
          startup: [],
          onFailure,
          spawnWorker() {
            const { worker, scope } = workerPair();
            const stone = fakeStone(scope, (position) => (position.endsWith("e2e4") ? "e7e5" : "e2e4"));
            stones.push(stone);
            hostStone(scope, () => Promise.resolve(stone.Go));
            return worker;
          },
        }),
      after: clock.after,
      nextFrame: (task) => {
        task();
        return () => undefined;
      },
    });
    controller.connect();
    await settleAll();
    return { controller, clock, stones };
  }

  test("gives each position its own output when the visitor moves on mid-search", async () => {
    const { controller, clock, stones } = await connected();
    clock.pass(settleMs);
    await settleAll();
    play(controller, "e4");
    stones[0]?.say("info depth 30 score cp 999 nodes 9 pv e2e4");
    clock.pass(settleMs);
    await settleAll();
    expect(controller.view().result).toMatchObject({ depth: 1, score: { cp: -25 } });
    expect(controller.view().previous).toMatchObject({ depth: 1, score: { cp: 25 } });
    expect(stones[0]?.received).toEqual([
      startCommand,
      "go infinite",
      "stop",
      `${startCommand} e2e4`,
      "go infinite",
    ]);
  });

  test("reports a worker that exits, and searches again on a new one after a retry", async () => {
    const { controller, clock, stones } = await connected();
    clock.pass(settleMs);
    await settleAll();
    stones[0]?.exit();
    await settleAll();
    expect(controller.view().status).toBe("failed");
    controller.retry();
    clock.pass(settleMs);
    await settleAll();
    expect(stones).toHaveLength(2);
    expect(controller.view()).toMatchObject({ status: "searching", searchDepth: 1 });
  });
});
