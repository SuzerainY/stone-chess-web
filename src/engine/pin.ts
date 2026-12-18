import pin from "./pin.json";

export const stoneVersion: string = pin.tag;

const assetRoot = `/engine/${pin.tag}`;

export const engineAssets = {
  wasm: `${assetRoot}/stone.wasm`,
  wasmExec: `${assetRoot}/wasm_exec.js`,
} as const;
