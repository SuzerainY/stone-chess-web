import type { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";
import { moveEquals } from "chessops/util";

export type MoveNode = {
  readonly move: NormalMove;
  readonly san: string;
  readonly children: readonly MoveNode[];
};

export type MoveTree = {
  readonly start: Chess;
  readonly children: readonly MoveNode[];
};

export type Path = readonly number[];

export function emptyTree(start: Chess): MoveTree {
  return { start, children: [] };
}

function walk(children: readonly MoveNode[], path: Path): readonly MoveNode[] {
  const [index, ...rest] = path;
  const node = index === undefined ? undefined : children[index];
  return node === undefined ? [] : [node, ...walk(node.children, rest)];
}

export function nodesAlong(tree: MoveTree, path: Path): readonly MoveNode[] {
  return walk(tree.children, path);
}

function updateAt(
  children: readonly MoveNode[],
  path: Path,
  update: (children: readonly MoveNode[]) => readonly MoveNode[],
): readonly MoveNode[] {
  const [index, ...rest] = path;
  if (index === undefined) {
    return update(children);
  }
  return children.map((node, at) => (at === index ? { ...node, children: updateAt(node.children, rest, update) } : node));
}

function firstWith(children: readonly MoveNode[], move: NormalMove, san: string): readonly MoveNode[] {
  const existing = children.find((child) => moveEquals(child.move, move));
  return [existing ?? { move, san, children: [] }, ...children.filter((child) => child !== existing)];
}

export function playFirst(tree: MoveTree, path: Path, move: NormalMove, san: string): { tree: MoveTree; path: Path } {
  return {
    tree: { ...tree, children: updateAt(tree.children, path, (children) => firstWith(children, move, san)) },
    path: [...path, 0],
  };
}
