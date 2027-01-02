import type { StoneWorker } from "../engine";
import type { WorkerReply } from "../messages";
import type { GoConstructor, GoRuntime, WorkerScope } from "../worker-host";

export type FakeStone = {
  readonly received: readonly string[];
  readonly Go: GoConstructor;
  readonly searching: () => boolean;
  readonly say: (line: string) => void;
  readonly finishSearch: () => void;
  readonly exit: () => void;
};

export type WorkerPair = {
  readonly worker: StoneWorker;
  readonly scope: WorkerScope;
  readonly terminated: () => boolean;
};

export const emptyModule = new WebAssembly.Module(new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]));

export function settle(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

export async function settleAll(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) {
    await settle();
  }
}

function deliver(target: EventTarget, data: unknown, open: () => boolean) {
  queueMicrotask(() => open() && target.dispatchEvent(new MessageEvent("message", { data })));
}

const evenAfterTermination = () => true;

export function workerPair(): WorkerPair {
  const page = new EventTarget();
  const inside = new EventTarget();
  let alive = true;
  const isAlive = () => alive;
  const scope: WorkerScope = {
    addEventListener: inside.addEventListener.bind(inside),
    removeEventListener: inside.removeEventListener.bind(inside),
    dispatchEvent: inside.dispatchEvent.bind(inside),
    postMessage: (reply: WorkerReply) => deliver(page, reply, evenAfterTermination),
  };
  const worker: StoneWorker = {
    postMessage: (request: unknown) => deliver(inside, request, isAlive),
    addEventListener: page.addEventListener.bind(page),
    terminate: () => {
      alive = false;
    },
  };
  return { worker, scope, terminated: () => !alive };
}

export function fakeStone(scope: WorkerScope, bestMove: (position: string) => string): FakeStone {
  const received: string[] = [];
  let position = "position startpos";
  let search: string | undefined;
  let exited: (() => void) | undefined;

  function post(line: string) {
    scope.postMessage(line);
  }

  function stopSearch() {
    if (search !== undefined) {
      post(`bestmove ${bestMove(search)}`);
      search = undefined;
    }
  }

  const answers: Readonly<Record<string, () => void>> = {
    uci: () => ["id name Stone 0.4.0", "uciok"].forEach(post),
    isready: () => post("readyok"),
    ucinewgame: stopSearch,
    stop: stopSearch,
    quit: () => {
      stopSearch();
      exited?.();
    },
  };

  function read(line: string) {
    received.push(line);
    const command = line.split(" ")[0] ?? "";
    if (command === "position" || command === "go") {
      stopSearch();
    }
    if (command === "position") {
      position = line;
    }
    if (command === "go") {
      search = position;
      post(`info depth 1 score cp 25 nodes 21 nps 21000 time 1 pv ${bestMove(position)}`);
    }
    answers[command]?.();
  }

  function listen(event: Event) {
    const data = (event as MessageEvent).data;
    if (typeof data === "string") {
      data.split("\n").forEach(read);
    }
  }

  class Go implements GoRuntime {
    argv: string[] = [];
    readonly importObject: WebAssembly.Imports = {};

    run(): Promise<void> {
      scope.addEventListener("message", listen);
      return new Promise((resolve) => {
        exited = () => {
          scope.removeEventListener("message", listen);
          resolve();
        };
      });
    }
  }

  return {
    received,
    Go,
    searching: () => search !== undefined,
    say: post,
    finishSearch: stopSearch,
    exit: () => exited?.(),
  };
}
