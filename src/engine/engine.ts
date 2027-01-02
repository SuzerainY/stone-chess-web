import type { Color, NormalMove } from "chessops/types";

import type { WorkerReply, WorkerRequest } from "./messages";
import { engineAssets } from "./pin";
import type { Score } from "./score";
import { firstRank, parseEngineLine, type SearchLine } from "./uci";

export type SearchRequest = {
  readonly position: string;
  readonly go: string;
  readonly rootTurn: Color;
};

export type SearchOutcome =
  | { readonly kind: "move"; readonly move: NormalMove; readonly score: Score | undefined }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

export type LineListener = (line: SearchLine) => void;

export type Engine = {
  readonly search: (request: SearchRequest, onLine?: LineListener) => Promise<SearchOutcome>;
  readonly stop: () => void;
  readonly newGame: () => void;
  readonly restart: () => void;
  readonly dispose: () => void;
};

export type StoneWorker = Pick<Worker, "postMessage" | "addEventListener" | "terminate">;

export type EngineOptions = {
  readonly module: Promise<WebAssembly.Module>;
  readonly startup: readonly string[];
  readonly onFailure: () => void;
  readonly spawnWorker: () => StoneWorker;
};

type PendingSearch = {
  readonly rootTurn: Color;
  readonly resolve: (outcome: SearchOutcome) => void;
  readonly onLine: LineListener | undefined;
  score: Score | undefined;
};

export async function compileStone(): Promise<WebAssembly.Module> {
  const response = await fetch(engineAssets.wasm);
  if (!response.ok) {
    throw new Error(`fetch ${engineAssets.wasm}: HTTP ${response.status}`);
  }
  return WebAssembly.compile(await response.arrayBuffer());
}

export function spawnStoneWorker(): StoneWorker {
  return new Worker(new URL("./stone-worker.ts", import.meta.url), { type: "module" });
}

function isBestMove(line: string): boolean {
  return parseEngineLine(line, "white").kind === "bestmove";
}

export function createEngine({ module, startup, onFailure, spawnWorker }: EngineOptions): Engine {
  let pending: PendingSearch | undefined;
  let superseded = 0;
  let worker = startWorker();

  function post(target: StoneWorker, request: WorkerRequest) {
    target.postMessage(request);
  }

  function send(line: string) {
    post(worker, line);
  }

  function settle(outcome: SearchOutcome) {
    const search = pending;
    pending = undefined;
    search?.resolve(outcome);
  }

  function supersede() {
    if (pending !== undefined) {
      settle({ kind: "cancelled" });
      superseded += 1;
    }
  }

  function fail() {
    settle({ kind: "failed" });
    onFailure();
  }

  function readLine(search: PendingSearch, line: string) {
    const parsed = parseEngineLine(line, search.rootTurn);
    switch (parsed.kind) {
      case "info":
        if ((parsed.line?.rank ?? firstRank) === firstRank) {
          search.score = parsed.score;
        }
        if (parsed.line !== undefined) {
          search.onLine?.(parsed.line);
        }
        return;
      case "bestmove":
        settle(parsed.move === undefined ? { kind: "failed" } : { kind: "move", move: parsed.move, score: search.score });
        return;
      case "other":
        return;
    }
  }

  function receiveLine(line: string) {
    if (superseded > 0) {
      if (isBestMove(line)) {
        superseded -= 1;
      }
      return;
    }
    if (pending !== undefined) {
      readLine(pending, line);
    }
  }

  function receive(reply: WorkerReply) {
    if (typeof reply === "string") {
      receiveLine(reply);
      return;
    }
    fail();
  }

  function startWorker(): StoneWorker {
    const next = spawnWorker();
    const isCurrent = () => next === worker;
    next.addEventListener("message", (event: MessageEvent<WorkerReply>) => isCurrent() && receive(event.data));
    next.addEventListener("error", () => isCurrent() && fail());
    startup.forEach((line) => post(next, line));
    module.then(
      (compiled) => post(next, { kind: "start", module: compiled, wasmExecUrl: engineAssets.wasmExec }),
      () => isCurrent() && fail(),
    );
    return next;
  }

  function stopWorker() {
    settle({ kind: "cancelled" });
    superseded = 0;
    worker.terminate();
  }

  return {
    search(request, onLine) {
      supersede();
      return new Promise((resolve) => {
        pending = { rootTurn: request.rootTurn, resolve, onLine, score: undefined };
        send(request.position);
        send(request.go);
      });
    },
    stop() {
      if (pending !== undefined) {
        send("stop");
      }
    },
    newGame() {
      supersede();
      send("ucinewgame");
    },
    restart() {
      stopWorker();
      worker = startWorker();
    },
    dispose: stopWorker,
  };
}
