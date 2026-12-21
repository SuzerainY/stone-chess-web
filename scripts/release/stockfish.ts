import { startUci, type UciEngine } from "./stone-process";

export const stockfishOptions: readonly string[] = ["setoption name Threads value 1", "setoption name Hash value 16"];

export async function startStockfish(path: string): Promise<UciEngine> {
  const stockfish = await startUci(path, []);
  for (const option of stockfishOptions) {
    await stockfish.setOption(option);
  }
  return stockfish;
}
