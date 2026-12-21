import type { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";

import { repetitionKey } from "@/game/rules";

import type { NonEmpty } from "./horizon";
import type { LevelId } from "./levels";
import { parseOpeningTable, tableMoves, type TableNode } from "./opening-table";
import tableData from "./opening-table.json";

export type TablePositions = ReadonlyMap<string, TableNode>;

export const tablePlies = 2;

function shippedPositions(): TablePositions {
  const parsed = parseOpeningTable(tableData);
  return parsed.kind === "ok" ? parsed.table.positions : new Map();
}

export const openingPositions: TablePositions = shippedPositions();

export function gamePly(position: Chess): number {
  return 2 * (position.fullmoves - 1) + (position.turn === "white" ? 0 : 1);
}

export function tableCandidates(positions: TablePositions, position: Chess, level: LevelId): readonly NormalMove[] {
  const node = gamePly(position) < tablePlies ? positions.get(repetitionKey(position)) : undefined;
  return node === undefined ? [] : tableMoves(node, level).map((entry) => entry.move);
}

export function pickUniform<T>(items: NonEmpty<T>, random: number): T {
  return items[Math.floor(random * items.length)] ?? items[0];
}

export function openingMove(candidates: readonly NormalMove[], random: () => number): NormalMove | undefined {
  const [first, ...rest] = candidates;
  return first === undefined ? undefined : pickUniform([first, ...rest], random());
}
