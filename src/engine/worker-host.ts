import type { StartRequest, WorkerReply, WorkerRequest } from "./messages";

export type GoRuntime = {
  argv: string[];
  readonly importObject: WebAssembly.Imports;
  readonly run: (instance: WebAssembly.Instance) => Promise<void>;
};

export type GoConstructor = new () => GoRuntime;

export type WorkerScope = Pick<EventTarget, "addEventListener" | "removeEventListener" | "dispatchEvent"> & {
  readonly postMessage: (reply: WorkerReply) => void;
};

export function hostStone(scope: WorkerScope, loadGo: (wasmExecUrl: string) => Promise<GoConstructor>): void {
  let held: string[] | undefined = [];

  function release() {
    const lines = held ?? [];
    held = undefined;
    lines.forEach((data) => scope.dispatchEvent(new MessageEvent("message", { data })));
  }

  async function start(request: StartRequest): Promise<void> {
    const Go = await loadGo(request.wasmExecUrl);
    const go = new Go();
    go.argv = ["stone"];
    const instance = await WebAssembly.instantiate(request.module, go.importObject);
    const running = go.run(instance);
    release();
    await running;
  }

  function stopped() {
    scope.postMessage({ kind: "stopped" });
  }

  scope.addEventListener("message", (event) => {
    const request = (event as MessageEvent<WorkerRequest>).data;
    if (typeof request === "string") {
      held?.push(request);
      return;
    }
    start(request).then(stopped, stopped);
  });
}
