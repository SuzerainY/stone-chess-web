import { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";
import { makeUci } from "chessops/util";

import { legalUciMove, legalUciMoves } from "@/game/moves";
import { replay, repetitionKey, ruleEnd, type Line } from "@/game/rules";
import { isObject, numberField, objectField, stringField, type JsonObject } from "@/lichess/json";

import { levelOrder, type LevelId } from "./levels";

export type TableMove = {
  readonly move: NormalMove;
  readonly loss: number;
  readonly stoneCp: number;
  readonly nodes: number;
};

export type TableNode = { readonly path: readonly NormalMove[]; readonly moves: readonly TableMove[] };

export type StoneSource = {
  readonly tag: string;
  readonly benchNodes: number;
  readonly nodes: number;
  readonly proposals: number;
};

export type StockfishSource = { readonly name: string; readonly nodes: number };

export type TableSource = { readonly stone: StoneSource; readonly stockfish: StockfishSource };

export type OpeningTable = { readonly source: TableSource; readonly positions: ReadonlyMap<string, TableNode> };

export type TableProblem = "shape" | "path" | "key" | "move" | "duplicate" | "loss";

export type ParsedTable =
  | { readonly kind: "ok"; readonly table: OpeningTable }
  | { readonly kind: "error"; readonly key: string | undefined; readonly problem: TableProblem };

type Failed = { readonly kind: "error"; readonly problem: TableProblem };

type Parsed<T> = { readonly kind: "ok"; readonly value: T } | Failed;

export const tableWindowCp: Readonly<Record<LevelId, number>> = {
  beginner: 40,
  casual: 40,
  club: 40,
  strongClub: 40,
  full: 15,
};

export const widestWindowCp = Math.max(...levelOrder.map((level) => tableWindowCp[level]));

export function tableMoves(node: TableNode, level: LevelId): readonly TableMove[] {
  return node.moves.filter((move) => move.loss <= tableWindowCp[level]);
}

function lineOf(path: readonly NormalMove[]): Line {
  return replay(Chess.default(), path);
}

export function nodeKey(path: readonly NormalMove[]): string {
  return repetitionKey(lineOf(path).current);
}

function ok<T>(value: T): Parsed<T> {
  return { kind: "ok", value };
}

function failed(problem: TableProblem): Failed {
  return { kind: "error", problem };
}

function countField(object: JsonObject, key: string): number | undefined {
  const value = numberField(object, key);
  return value !== undefined && Number.isInteger(value) && value > 0 ? value : undefined;
}

function stoneSource(stone: JsonObject): StoneSource | undefined {
  const tag = stringField(stone, "tag");
  const benchNodes = countField(stone, "benchNodes");
  const nodes = countField(stone, "nodes");
  const proposals = countField(stone, "proposals");
  return tag === undefined || benchNodes === undefined || nodes === undefined || proposals === undefined
    ? undefined
    : { tag, benchNodes, nodes, proposals };
}

function stockfishSource(stockfish: JsonObject): StockfishSource | undefined {
  const name = stringField(stockfish, "name");
  const nodes = countField(stockfish, "nodes");
  return name === undefined || nodes === undefined ? undefined : { name, nodes };
}

function tableSource(root: JsonObject): TableSource | undefined {
  const stoneObject = objectField(root, "stone");
  const stockfishObject = objectField(root, "stockfish");
  const stone = stoneObject === undefined ? undefined : stoneSource(stoneObject);
  const stockfish = stockfishObject === undefined ? undefined : stockfishSource(stockfishObject);
  return stone === undefined || stockfish === undefined ? undefined : { stone, stockfish };
}

function stringArray(value: unknown): readonly string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : undefined;
}

type ParsedPath = { readonly path: readonly NormalMove[]; readonly position: Chess };

function parsePath(key: string, value: unknown): Parsed<ParsedPath> {
  const tokens = stringArray(value);
  if (tokens === undefined) {
    return failed("shape");
  }
  const path = legalUciMoves(Chess.default(), tokens);
  const line = path === undefined ? undefined : lineOf(path);
  if (path === undefined || line === undefined || ruleEnd(line) !== undefined) {
    return failed("path");
  }
  return repetitionKey(line.current) === key ? ok({ path, position: line.current }) : failed("key");
}

function parseMove(position: Chess, value: unknown): Parsed<TableMove> {
  const object = isObject(value) ? value : {};
  const text = stringField(object, "move");
  const loss = numberField(object, "loss");
  const stoneCp = numberField(object, "stoneCp");
  const nodes = countField(object, "nodes");
  if (text === undefined || loss === undefined || stoneCp === undefined || nodes === undefined) {
    return failed("shape");
  }
  const move = legalUciMove(position, text);
  if (move === undefined) {
    return failed("move");
  }
  return loss <= widestWindowCp ? ok({ move, loss, stoneCp, nodes }) : failed("loss");
}

function parseMoves(position: Chess, values: readonly unknown[]): Parsed<readonly TableMove[]> {
  const moves: TableMove[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const move = parseMove(position, value);
    if (move.kind === "error") {
      return move;
    }
    const uci = makeUci(move.value.move);
    if (seen.has(uci)) {
      return failed("duplicate");
    }
    seen.add(uci);
    moves.push(move.value);
  }
  return ok(moves);
}

function parseNode(key: string, value: unknown): Parsed<TableNode> {
  const object = isObject(value) ? value : {};
  const moveValues = object.moves;
  if (!Array.isArray(moveValues)) {
    return failed("shape");
  }
  const path = parsePath(key, object.path);
  if (path.kind === "error") {
    return path;
  }
  const moves = parseMoves(path.value.position, moveValues);
  return moves.kind === "error" ? moves : ok({ path: path.value.path, moves: moves.value });
}

export function parseOpeningTable(value: unknown): ParsedTable {
  const root = isObject(value) ? value : {};
  const source = tableSource(root);
  const positions = objectField(root, "positions");
  if (source === undefined || positions === undefined) {
    return { kind: "error", key: undefined, problem: "shape" };
  }
  const nodes = new Map<string, TableNode>();
  for (const [key, entry] of Object.entries(positions)) {
    const node = parseNode(key, entry);
    if (node.kind === "error") {
      return { kind: "error", key, problem: node.problem };
    }
    nodes.set(key, node.value);
  }
  return { kind: "ok", table: { source, positions: nodes } };
}

function moveJson(move: TableMove) {
  return { move: makeUci(move.move), loss: move.loss, stoneCp: move.stoneCp, nodes: move.nodes };
}

export function tableJson(table: OpeningTable): string {
  const positions = Object.fromEntries(
    [...table.positions].map(([key, node]) => [key, { path: node.path.map(makeUci), moves: node.moves.map(moveJson) }]),
  );
  return `${JSON.stringify({ ...table.source, positions }, null, 2)}\n`;
}
