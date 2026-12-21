export type StartRequest = {
  readonly kind: "start";
  readonly module: WebAssembly.Module;
  readonly wasmExecUrl: string;
};

export type WorkerRequest = StartRequest | string;

export type WorkerReply = string | { readonly kind: "stopped" };
