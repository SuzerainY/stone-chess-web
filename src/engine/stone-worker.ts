import { hostStone, type GoConstructor, type WorkerScope } from "./worker-host";

async function loadGo(wasmExecUrl: string): Promise<GoConstructor> {
  await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ wasmExecUrl);
  return (globalThis as unknown as { readonly Go: GoConstructor }).Go;
}

hostStone(globalThis as unknown as WorkerScope, loadGo);
