import { describe, expect, test } from "vitest";

import { createEngine, type Engine, type SearchOutcome } from "./engine";
import { emptyModule, fakeStone, settleAll, workerPair, type FakeStone, type WorkerPair } from "./testdata/fake-stone";
import type { SearchLine } from "./uci";
import { hostStone } from "./worker-host";

const startup = ["setoption name Hash value 64", "setoption name Move Overhead value 250"];

const bestMoves: Readonly<Record<string, string>> = {
  "position startpos": "e2e4",
  "position startpos moves e2e4": "c7c5",
  "position startpos moves d2d4": "g8f6",
};

type Harness = {
  readonly engine: Engine;
  readonly workers: WorkerPair[];
  readonly stones: FakeStone[];
  readonly failures: () => number;
};

function harness(): Harness {
  const workers: WorkerPair[] = [];
  const stones: FakeStone[] = [];
  let failures = 0;
  const engine = createEngine({
    module: Promise.resolve(emptyModule),
    startup,
    onFailure: () => {
      failures += 1;
    },
    spawnWorker: () => {
      const pair = workerPair();
      const stone = fakeStone(pair.scope, (position) => bestMoves[position] ?? "a2a3");
      hostStone(pair.scope, async () => stone.Go);
      workers.push(pair);
      stones.push(stone);
      return pair.worker;
    },
  });
  return { engine, workers, stones, failures: () => failures };
}

function search(engine: Engine, position: string): Promise<SearchOutcome> {
  return engine.search({ position, go: "go nodes 400", rootTurn: "white" });
}

function latest<T>(items: readonly T[]): T {
  const item = items.at(-1);
  if (item === undefined) {
    throw new Error("no worker was started");
  }
  return item;
}

type Analysis = { readonly outcome: Promise<SearchOutcome>; readonly lines: SearchLine[] };

function analyse(engine: Engine, position: string): Analysis {
  const lines: SearchLine[] = [];
  const outcome = engine.search({ position, go: "go infinite", rootTurn: "white" }, (line) => lines.push(line));
  return { outcome, lines };
}

function depths({ lines }: Analysis): number[] {
  return lines.map((line) => line.depth);
}

function info(depth: number, cp: number, moves: string, rank = ""): string {
  return `info depth ${depth}${rank} score cp ${cp} nodes ${depth * 100} nps 100000 time ${depth} pv ${moves}`;
}

const e2e4 = { kind: "move", move: { from: 12, to: 28 }, score: { kind: "cp", cp: 25 } };

describe("createEngine", () => {
  test("sends the startup options before the first search, which Stone reads once it runs", async () => {
    const { engine, stones } = harness();
    const outcome = search(engine, "position startpos");
    await settleAll();
    latest(stones).finishSearch();
    expect(await outcome).toEqual(e2e4);
    expect(latest(stones).received).toEqual([...startup, "position startpos", "go nodes 400"]);
  });

  test("cancels a search that a new one replaces, and discards the replaced search's bestmove", async () => {
    const { engine, stones } = harness();
    const replaced = search(engine, "position startpos moves e2e4");
    await settleAll();
    const current = search(engine, "position startpos");
    expect(await replaced).toEqual({ kind: "cancelled" });
    await settleAll();
    expect(latest(stones).searching()).toBe(true);
    latest(stones).finishSearch();
    expect(await current).toEqual(e2e4);
  });

  test("discards the bestmove of a search replaced before Stone started", async () => {
    const { engine, stones } = harness();
    const replaced = search(engine, "position startpos moves d2d4");
    const current = search(engine, "position startpos");
    await settleAll();
    latest(stones).finishSearch();
    expect(await replaced).toEqual({ kind: "cancelled" });
    expect(await current).toEqual(e2e4);
  });

  test("cancels a search when a new game starts, and discards its bestmove", async () => {
    const { engine, stones } = harness();
    const abandoned = search(engine, "position startpos moves e2e4");
    await settleAll();
    engine.newGame();
    expect(await abandoned).toEqual({ kind: "cancelled" });
    const next = search(engine, "position startpos");
    await settleAll();
    latest(stones).finishSearch();
    expect(await next).toEqual(e2e4);
  });

  test("restarts on a new worker, cancelling the search and terminating the old worker", async () => {
    const { engine, workers, stones } = harness();
    const abandoned = search(engine, "position startpos moves e2e4");
    await settleAll();
    engine.restart();
    expect(await abandoned).toEqual({ kind: "cancelled" });
    expect(workers.map((pair) => pair.terminated())).toEqual([true, false]);
    const next = search(engine, "position startpos");
    await settleAll();
    latest(stones).finishSearch();
    expect(await next).toEqual(e2e4);
    expect(latest(stones).received).toEqual([...startup, "position startpos", "go nodes 400"]);
  });

  test("fails the search and reports the failure when Stone exits", async () => {
    const { engine, stones, failures } = harness();
    const outcome = search(engine, "position startpos");
    await settleAll();
    latest(stones).exit();
    expect(await outcome).toEqual({ kind: "failed" });
    expect(failures()).toBe(1);
  });

  test("terminates the worker when disposed", async () => {
    const { engine, workers } = harness();
    await settleAll();
    engine.dispose();
    expect(latest(workers).terminated()).toBe(true);
  });
});

describe("streaming and stopping a search", () => {
  test("hands over each completed depth as it arrives, while the search runs", async () => {
    const { engine, stones } = harness();
    const analysis = analyse(engine, "position startpos");
    await settleAll();
    expect(depths(analysis)).toEqual([1]);
    latest(stones).say(info(2, 31, "e2e4 e7e5"));
    await settleAll();
    expect(latest(stones).searching()).toBe(true);
    expect(analysis.lines.at(-1)).toEqual({
      depth: 2,
      rank: 1,
      score: { kind: "cp", cp: 31 },
      nodes: 200,
      moves: [
        { from: 12, to: 28 },
        { from: 52, to: 36 },
      ],
    });
  });

  test("ends a stopped search with its own move, last score and every depth sent before its bestmove", async () => {
    const { engine, workers, stones } = harness();
    const analysis = analyse(engine, "position startpos");
    await settleAll();
    engine.stop();
    latest(stones).say(info(2, 31, "e2e4"));
    expect(await analysis.outcome).toEqual({ ...e2e4, score: { kind: "cp", cp: 31 } });
    expect(depths(analysis)).toEqual([1, 2]);
    expect(latest(stones).received.slice(startup.length)).toEqual(["position startpos", "go infinite", "stop"]);
    expect(workers.map((pair) => pair.terminated())).toEqual([false]);
  });

  test("searches again on the same worker after a stop, without clearing the hash", async () => {
    const { engine, workers, stones } = harness();
    const first = analyse(engine, "position startpos");
    await settleAll();
    engine.stop();
    await first.outcome;
    const again = analyse(engine, "position startpos");
    await settleAll();
    engine.stop();
    expect(await again.outcome).toEqual(e2e4);
    expect(workers).toHaveLength(1);
    expect(latest(stones).received).not.toContain("ucinewgame");
  });

  test("gives one outcome when the search ends by itself as the stop is sent, and the next search its own", async () => {
    const { engine, stones } = harness();
    const ended = analyse(engine, "position startpos");
    await settleAll();
    latest(stones).finishSearch();
    engine.stop();
    expect(await ended.outcome).toEqual(e2e4);
    const next = analyse(engine, "position startpos moves e2e4");
    await settleAll();
    expect(latest(stones).searching()).toBe(true);
    latest(stones).finishSearch();
    expect(await next.outcome).toMatchObject({ kind: "move", move: { from: 50, to: 34 } });
  });

  test.each([
    ["while the stopped search still runs", () => undefined],
    ["while its own bestmove is on the way", (stone: FakeStone) => stone.finishSearch()],
  ])("keeps a stopped search's output from a search started straight after the stop, %s", async (_when, before) => {
    const { engine, stones } = harness();
    const stopped = analyse(engine, "position startpos moves e2e4");
    await settleAll();
    latest(stones).say(info(9, 90, "c7c5"));
    before(latest(stones));
    engine.stop();
    const next = analyse(engine, "position startpos");
    expect(await stopped.outcome).toEqual({ kind: "cancelled" });
    await settleAll();
    expect(depths(stopped)).toEqual([1]);
    expect(depths(next)).toEqual([1]);
    expect(latest(stones).searching()).toBe(true);
    latest(stones).finishSearch();
    expect(await next.outcome).toEqual(e2e4);
  });

  test("keeps the output of several searches replaced in a row from the last one", async () => {
    const { engine } = harness();
    const replaced = ["e2e4", "d2d4", "e2e4"].map((move) => analyse(engine, `position startpos moves ${move}`));
    const last = analyse(engine, "position startpos");
    await settleAll();
    expect(replaced.flatMap(depths)).toEqual([]);
    expect(depths(last)).toEqual([1]);
    engine.stop();
    expect(await last.outcome).toEqual(e2e4);
  });

  test("lets a listener replace the search it listens to", async () => {
    const { engine, stones } = harness();
    let next: Analysis | undefined;
    const first = engine.search({ position: "position startpos moves e2e4", go: "go infinite", rootTurn: "white" }, () => {
      next = analyse(engine, "position startpos");
    });
    await settleAll();
    expect(await first).toEqual({ kind: "cancelled" });
    latest(stones).finishSearch();
    expect(await next?.outcome).toEqual(e2e4);
    expect(next && depths(next)).toEqual([1]);
  });

  test("gives one outcome when stopped twice, and leaves the next search running", async () => {
    const { engine, stones } = harness();
    const analysis = analyse(engine, "position startpos");
    await settleAll();
    engine.stop();
    engine.stop();
    expect(await analysis.outcome).toEqual(e2e4);
    const next = analyse(engine, "position startpos");
    await settleAll();
    expect(latest(stones).searching()).toBe(true);
    expect(depths(next)).toEqual([1]);
  });

  test("sends nothing when stopped while idle", async () => {
    const { engine, stones } = harness();
    await settleAll();
    engine.stop();
    await settleAll();
    expect(latest(stones).received).toEqual(startup);
  });

  test("stops a search asked for before Stone started", async () => {
    const { engine } = harness();
    const analysis = analyse(engine, "position startpos");
    engine.stop();
    expect(await analysis.outcome).toEqual(e2e4);
  });

  test("cancels a stopping search on restart, and keeps the old worker's last output from the new one", async () => {
    const { engine, stones } = harness();
    const stopping = analyse(engine, "position startpos moves e2e4");
    await settleAll();
    engine.stop();
    latest(stones).say(info(9, 90, "c7c5"));
    latest(stones).finishSearch();
    engine.restart();
    const next = analyse(engine, "position startpos");
    expect(await stopping.outcome).toEqual({ kind: "cancelled" });
    await settleAll();
    expect(depths(next)).toEqual([1]);
    latest(stones).finishSearch();
    expect(await next.outcome).toEqual(e2e4);
  });

  test("waits for no bestmove of the old worker after a restart", async () => {
    const { engine, stones } = harness();
    analyse(engine, "position startpos moves e2e4");
    const replacement = analyse(engine, "position startpos moves d2d4");
    engine.restart();
    const next = analyse(engine, "position startpos");
    await settleAll();
    latest(stones).finishSearch();
    expect(await replacement.outcome).toEqual({ kind: "cancelled" });
    expect(await next.outcome).toEqual(e2e4);
  });

  test("cancels a stopping search on dispose, and reports nothing after it", async () => {
    const { engine, stones, failures } = harness();
    const stopping = analyse(engine, "position startpos");
    await settleAll();
    latest(stones).say(info(2, 31, "e2e4"));
    engine.stop();
    engine.dispose();
    expect(await stopping.outcome).toEqual({ kind: "cancelled" });
    await settleAll();
    expect(depths(stopping)).toEqual([1]);
    expect(failures()).toBe(0);
  });

  test("hands over a repeated depth like any other, and ends with the same score", async () => {
    const { engine, stones } = harness();
    const analysis = analyse(engine, "position startpos");
    await settleAll();
    latest(stones).say(info(1, 25, "e2e4"));
    engine.stop();
    expect(await analysis.outcome).toEqual(e2e4);
    expect(depths(analysis)).toEqual([1, 1]);
  });

  test("hands over every line of a depth, and ends with the first line's score", async () => {
    const { engine, stones } = harness();
    const analysis = analyse(engine, "position startpos");
    await settleAll();
    [info(2, 31, "e2e4", " multipv 1"), info(2, 12, "d2d4", " multipv 2")].forEach(latest(stones).say);
    engine.stop();
    expect(await analysis.outcome).toEqual({ ...e2e4, score: { kind: "cp", cp: 31 } });
    expect(analysis.lines.map((line) => line.rank)).toEqual([1, 1, 2]);
  });
});
