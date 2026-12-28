import type { Derivation, DerivedCell, TableCell } from "./paper";

const percent = 100;

export function derive({ kind, of: [from, by] }: Derivation): number {
  return kind === "difference" ? from - by : (1 - by / from) * percent;
}

export function formula({ kind, of: [from, by] }: Derivation): string {
  return kind === "difference" ? `${from} − ${by}` : `1 − ${by} / ${from}`;
}

const displayedNumber = /-?\d+(?:\.(\d+))?/;

export function follows(cell: DerivedCell): boolean {
  const match = displayedNumber.exec(cell.value);
  if (match === null) {
    return false;
  }
  const decimals = match[1]?.length ?? 0;
  return derive(cell.derivation).toFixed(decimals) === Number(match[0]).toFixed(decimals);
}

export const isDerived = (cell: TableCell): cell is DerivedCell => typeof cell !== "string";

export const cellText = (cell: TableCell): string => (isDerived(cell) ? cell.value : cell);
