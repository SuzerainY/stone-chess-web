import { Chess } from "chessops/chess";
import type { NormalMove, SquareName } from "chessops/types";
import { makeUci, parseSquare } from "chessops/util";

import { repetitionKey } from "@/game/rules";
import { levelOrder, type LevelId } from "@/play/levels";
import { nodeKey, tableMoves, type OpeningTable, type TableMove, type TableNode } from "@/play/opening-table";

import { pathText, tableGames } from "./opening-table-builder";
import { gameAfter, type SetGame } from "./positions";
import { judgeMove, lossText, scoreText, type JudgedMove, type StockfishScores } from "./stockfish-loss";

export type GateRow = {
  readonly path: readonly NormalMove[];
  readonly level: LevelId;
  readonly stored: TableMove;
  readonly judged: JudgedMove;
};

type GateCheck = { readonly game: SetGame; readonly level: LevelId; readonly stored: TableMove };

export const releaseGateCp: Readonly<Record<LevelId, number>> = {
  beginner: 60,
  casual: 60,
  club: 60,
  strongClub: 60,
  full: 25,
};

export const breadthMoves = 2;

export const clubLevels: readonly LevelId[] = ["club", "strongClub"];

function played(from: SquareName, to: SquareName): NormalMove {
  return { from: parseSquare(from), to: parseSquare(to) };
}

export const fullBreadthPaths: readonly (readonly NormalMove[])[] = [
  [],
  [played("e2", "e4")],
  [played("d2", "d4")],
  [played("c2", "c4")],
  [played("g1", "f3")],
];

export function coverageFailures(table: OpeningTable, games: readonly SetGame[] = tableGames()): readonly string[] {
  const expected = new Map(games.map((game) => [repetitionKey(game.line.current), game.moves] as const));
  const missing = [...expected]
    .filter(([key]) => !table.positions.has(key))
    .map(([, path]) => `the table lacks ${pathText(path)}`);
  const extra = [...table.positions]
    .filter(([key]) => !expected.has(key))
    .map(([, node]) => `the table holds ${pathText(node.path)}, outside its tree`);
  return [...missing, ...extra];
}

function keptAt(table: OpeningTable, path: readonly NormalMove[], level: LevelId): number {
  const node = table.positions.get(nodeKey(path));
  return node === undefined ? 0 : tableMoves(node, level).length;
}

function narrowFull(table: OpeningTable): readonly string[] {
  return fullBreadthPaths
    .filter((path) => keptAt(table, path, "full") < breadthMoves)
    .map(
      (path) =>
        `full keeps ${keptAt(table, path, "full")} moves at ${pathText(path)}, fewer than ${breadthMoves}`,
    );
}

function isBroad(node: TableNode, level: LevelId): boolean {
  return tableMoves(node, level).length >= breadthMoves;
}

function narrowClubs(table: OpeningTable): readonly string[] {
  const nodes = [...table.positions.values()];
  return clubLevels.flatMap((level) => {
    const broad = nodes.filter((node) => isBroad(node, level)).length;
    return 2 * broad > nodes.length
      ? []
      : [`${level} keeps ${breadthMoves} or more moves at ${broad} of ${nodes.length} nodes, not a majority`];
  });
}

export function breadthFailures(table: OpeningTable): readonly string[] {
  return [...narrowFull(table), ...narrowClubs(table)];
}

export function structuralFailures(table: OpeningTable): readonly string[] {
  return [...coverageFailures(table), ...breadthFailures(table)];
}

function gateChecks(table: OpeningTable): readonly GateCheck[] {
  return [...table.positions.values()].flatMap((node) => {
    const game = gameAfter(Chess.default(), node.path);
    return levelOrder.flatMap((level) => tableMoves(node, level).map((stored) => ({ game, level, stored })));
  });
}

export async function gateRows(score: StockfishScores, table: OpeningTable, nodes: number): Promise<GateRow[]> {
  const rows: GateRow[] = [];
  for (const { game, level, stored } of gateChecks(table)) {
    const judged = await judgeMove(score, game, stored.move, nodes, [releaseGateCp[level]]);
    rows.push({ path: game.moves, level, stored, judged });
  }
  return rows;
}

function isOverGate(row: GateRow): boolean {
  return row.judged.final.loss > releaseGateCp[row.level];
}

function lossPhrase(loss: number): string {
  return Number.isFinite(loss) ? `${Math.round(loss)} cp` : "to mate";
}

export function gateFailures(rows: readonly GateRow[]): readonly string[] {
  return rows
    .filter(isOverGate)
    .map(
      (row) =>
        `${row.level} at ${pathText(row.path)} ${makeUci(row.stored.move)}: ` +
        `loses ${lossPhrase(row.judged.final.loss)}, over ${releaseGateCp[row.level]}`,
    );
}

export function formatGateRows(rows: readonly GateRow[]): string {
  const header = ["path", "level", "move", "stored loss", "first loss", "loss", "nodes", "stockfish move"].join("\t");
  const lines = rows.map((row) =>
    [
      pathText(row.path),
      row.level,
      makeUci(row.stored.move),
      lossText(row.stored.loss),
      lossText(row.judged.first.loss),
      lossText(row.judged.final.loss),
      row.judged.final.nodes,
      scoreText(row.judged.final.moveScore),
    ].join("\t"),
  );
  return [header, ...lines].join("\n");
}
