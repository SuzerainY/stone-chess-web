import type { Color } from "./game";

export type MaterialLead = {
  readonly color: Color;
  readonly points: number;
};

const pieceValues: Readonly<Record<string, number>> = {
  P: 1,
  N: 3,
  B: 3,
  R: 5,
  Q: 9,
  p: -1,
  n: -3,
  b: -3,
  r: -5,
  q: -9,
};

function balanceOf(placement: string): number {
  return [...placement].reduce((sum, symbol) => sum + (pieceValues[symbol] ?? 0), 0);
}

export function materialLead(fen: string): MaterialLead | undefined {
  const balance = balanceOf(fen.split(" ")[0] ?? "");
  if (balance === 0) {
    return undefined;
  }
  return { color: balance > 0 ? "white" : "black", points: Math.abs(balance) };
}
