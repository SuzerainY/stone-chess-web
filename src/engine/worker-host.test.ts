import { describe, expect, test } from "vitest";

import type { WorkerReply } from "./messages";
import { emptyModule, fakeStone, settleAll, workerPair, type FakeStone } from "./testdata/fake-stone";
import { hostStone, type GoConstructor } from "./worker-host";

type Hosted = {
  readonly stone: FakeStone;
  readonly replies: WorkerReply[];
  readonly send: (request: unknown) => void;
  readonly loadGo: (go: Promise<GoConstructor>) => void;
};

function hosted(): Hosted {
  const pair = workerPair();
  const stone = fakeStone(pair.scope, () => "e2e4");
  const replies: WorkerReply[] = [];
  pair.worker.addEventListener("message", (event) => replies.push((event as MessageEvent<WorkerReply>).data));
  let loading: Promise<GoConstructor> = Promise.resolve(stone.Go);
  hostStone(pair.scope, () => loading);
  return {
    stone,
    replies,
    send: (request) => pair.worker.postMessage(request),
    loadGo: (go) => {
      loading = go;
    },
  };
}

const start = { kind: "start", module: emptyModule, wasmExecUrl: "/engine/v0.4.0/wasm_exec.js" } as const;

describe("hostStone", () => {
  test("holds the lines that arrive before Stone runs and gives them to Stone in order, once", async () => {
    const { stone, replies, send, loadGo } = hosted();
    let loaded: (go: GoConstructor) => void = () => undefined;
    loadGo(new Promise((resolve) => (loaded = resolve)));
    send("setoption name Hash value 64");
    send(start);
    send("isready");
    await settleAll();
    expect(stone.received).toEqual([]);
    send("position startpos");
    await settleAll();
    loaded(stone.Go);
    await settleAll();
    expect(stone.received).toEqual(["setoption name Hash value 64", "isready", "position startpos"]);
    expect(replies).toEqual(["readyok"]);
  });

  test("lets Stone read the lines that arrive once it runs, once each", async () => {
    const { stone, replies, send } = hosted();
    send(start);
    await settleAll();
    send("isready");
    send("position startpos\ngo nodes 400");
    await settleAll();
    expect(stone.received).toEqual(["isready", "position startpos", "go nodes 400"]);
    expect(replies).toEqual(["readyok", "info depth 1 score cp 25 nodes 21 nps 21000 time 1 pv e2e4"]);
  });

  test("reports that Stone stopped when it quits, and Stone reads nothing after", async () => {
    const { stone, replies, send } = hosted();
    send(start);
    await settleAll();
    send("quit");
    await settleAll();
    send("isready");
    await settleAll();
    expect(stone.received).toEqual(["quit"]);
    expect(replies).toEqual([{ kind: "stopped" }]);
  });

  test("reports that Stone stopped when wasm_exec.js does not load", async () => {
    const { replies, send, loadGo } = hosted();
    loadGo(Promise.reject(new Error("404")));
    send(start);
    await settleAll();
    expect(replies).toEqual([{ kind: "stopped" }]);
  });
});
