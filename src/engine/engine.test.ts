import { describe, expect, test } from "vitest";

import { createEngine, type Engine, type SearchOutcome } from "./engine";
import { emptyModule, fakeStone, settleAll, workerPair, type FakeStone, type WorkerPair } from "./testdata/fake-stone";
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
