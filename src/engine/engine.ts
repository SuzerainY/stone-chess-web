import type { Color, NormalMove } from "chessops/types";

import type { WorkerReply, WorkerRequest } from "./messages";
import { engineAssets } from "./pin";
import type { Score } from "./score";
import { parseEngineLine } from "./uci";

export type SearchRequest = {
  readonly position: string;
  readonly go: string;
  readonly rootTurn: Color;
};

export type SearchOutcome =
  | { readonly kind: "move"; readonly move: NormalMove; readonly score: Score | undefined }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

export type Engine = {
  readonly search: (request: SearchRequest) => Promise<SearchOutcome>;
  readonly newGame: () => void;
  readonly restart: () => void;
  readonly dispose: () => void;
};

export type EngineOptions = {
  readonly module: Promise<WebAssembly.Module>;
  readonly startup: readonly string[];
  readonly onFailure: () => void;
};

type PendingSearch = {
  readonly rootTurn: Color;
  readonly resolve: (outcome: SearchOutcome) => void;
  score: Score | undefined;
};

export async function compileStone(): Promise<WebAssembly.Module> {
  const response = await fetch(engineAssets.wasm);
  if (!response.ok) {
    throw new Error(`fetch ${engineAssets.wasm}: HTTP ${response.status}`);
  }
  return WebAssembly.compile(await response.arrayBuffer());
}

export function createEngine({ module, startup, onFailure }: EngineOptions): Engine {
  let pending: PendingSearch | undefined;
  let worker = startWorker();

  function post(target: Worker, request: WorkerRequest) {
    target.postMessage(request);
  }

  function send(line: string) {
    post(worker, { kind: "command", line });
  }

  function settle(outcome: SearchOutcome) {
    const search = pending;
    pending = undefined;
    search?.resolve(outcome);
  }

  function fail() {
    settle({ kind: "failed" });
    onFailure();
  }

  function readLine(search: PendingSearch, line: string) {
    const parsed = parseEngineLine(line, search.rootTurn);
    switch (parsed.kind) {
      case "info":
        search.score = parsed.score;
        return;
      case "bestmove":
        settle(parsed.move === undefined ? { kind: "failed" } : { kind: "move", move: parsed.move, score: search.score });
        return;
      case "other":
        return;
    }
  }

  function receive(reply: WorkerReply) {
    switch (reply.kind) {
      case "line":
        if (pending !== undefined) {
          readLine(pending, reply.line);
        }
        return;
      case "stopped":
        fail();
        return;
    }
  }

  function startWorker(): Worker {
    const next = new Worker(new URL("./stone-worker.ts", import.meta.url), { type: "module" });
    const isCurrent = () => next === worker;
    next.addEventListener("message", (event: MessageEvent<WorkerReply>) => isCurrent() && receive(event.data));
    next.addEventListener("error", () => isCurrent() && fail());
    startup.forEach((line) => post(next, { kind: "command", line }));
    module.then(
      (compiled) => post(next, { kind: "start", module: compiled, wasmExecUrl: engineAssets.wasmExec }),
      () => isCurrent() && fail(),
    );
    return next;
  }

  function stopWorker() {
    settle({ kind: "cancelled" });
    worker.terminate();
  }

  return {
    search(request) {
      return new Promise((resolve) => {
        pending = { rootTurn: request.rootTurn, resolve, score: undefined };
        send(request.position);
        send(request.go);
      });
    },
    newGame() {
      send("ucinewgame");
    },
    restart() {
      stopWorker();
      worker = startWorker();
    },
    dispose: stopWorker,
  };
}
