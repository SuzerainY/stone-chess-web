export type WorkerRequest =
  | { readonly kind: "start"; readonly module: WebAssembly.Module; readonly wasmExecUrl: string }
  | { readonly kind: "command"; readonly line: string };

export type WorkerReply = { readonly kind: "line"; readonly line: string } | { readonly kind: "stopped" };
