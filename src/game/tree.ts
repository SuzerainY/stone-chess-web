import type { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";
import { moveEquals } from "chessops/util";

import type { Score } from "@/engine/score";

export type TraceEntry = {
  readonly depth: number;
  readonly nodes: number;
  readonly score: Score;
  readonly move: NormalMove;
};

export type SearchResult = {
  readonly depth: number;
  readonly nodes: number;
  readonly score: Score;
  readonly moves: readonly NormalMove[];
  readonly trace: readonly TraceEntry[];
};

export type Analysis = SearchResult & { readonly searchedMs: number };

export type MoveNode = {
  readonly move: NormalMove;
  readonly san: string;
  readonly analysis?: Analysis;
  readonly children: readonly MoveNode[];
};

export type MoveTree = {
  readonly start: Chess;
  readonly analysis?: Analysis;
  readonly children: readonly MoveNode[];
};

export type Path = readonly number[];

export type PlaceInTree = { readonly tree: MoveTree; readonly path: Path };

type UpdateChildren = (children: readonly MoveNode[]) => readonly MoveNode[];

const mainChild = 0;

export function emptyTree(start: Chess): MoveTree {
  return { start, children: [] };
}

export function nodesAlong(tree: MoveTree, path: Path): readonly MoveNode[] {
  const nodes: MoveNode[] = [];
  let children = tree.children;
  for (const index of path) {
    const node = children[index];
    if (node === undefined) {
      break;
    }
    nodes.push(node);
    children = node.children;
  }
  return nodes;
}

function replaceAt(children: readonly MoveNode[], index: number | undefined, node: MoveNode): readonly MoveNode[] {
  return children.map((child, at) => (at === index ? node : child));
}

function updateAt(tree: MoveTree, path: Path, update: UpdateChildren): MoveTree {
  const nodes = nodesAlong(tree, path);
  if (nodes.length < path.length) {
    return tree;
  }
  const updated = nodes.reduceRight(
    (children, node, depth) =>
      replaceAt((nodes[depth - 1] ?? tree).children, path[depth], { ...node, children }),
    update((nodes.at(-1) ?? tree).children),
  );
  return { ...tree, children: updated };
}

export function endAt(tree: MoveTree, path: Path): MoveTree {
  return updateAt(tree, path, () => []);
}

type Step = { readonly node: MoveNode; readonly previous: Step | undefined };

function stepsTo(children: readonly MoveNode[], previous: Step | undefined): readonly Step[] {
  return children.toReversed().map((node) => ({ node, previous }));
}

function lineTo(last: Step): readonly MoveNode[] {
  const line: MoveNode[] = [];
  for (let step: Step | undefined = last; step !== undefined; step = step.previous) {
    line.push(step.node);
  }
  return line.reverse();
}

export function linesAfter(tree: MoveTree, path: Path): readonly (readonly MoveNode[])[] {
  const lines: (readonly MoveNode[])[] = [];
  const pending = [...stepsTo((nodesAlong(tree, path).at(-1) ?? tree).children, undefined)];
  for (let step = pending.pop(); step !== undefined; step = pending.pop()) {
    if (step.node.children.length === 0) {
      lines.push(lineTo(step));
    } else {
      pending.push(...stepsTo(step.node.children, step));
    }
  }
  return lines;
}

function firstWith(children: readonly MoveNode[], move: NormalMove, san: string): readonly MoveNode[] {
  const existing = children.find((child) => moveEquals(child.move, move));
  return [existing ?? { move, san, children: [] }, ...children.filter((child) => child !== existing)];
}

export function playFirst(tree: MoveTree, path: Path, move: NormalMove, san: string): PlaceInTree {
  return {
    tree: updateAt(tree, path, (children) => firstWith(children, move, san)),
    path: [...path, mainChild],
  };
}

export function addMove(tree: MoveTree, path: Path, move: NormalMove, san: string): PlaceInTree {
  const siblings = (nodesAlong(tree, path).at(-1) ?? tree).children;
  const existing = siblings.findIndex((child) => moveEquals(child.move, move));
  return existing < 0
    ? {
        tree: updateAt(tree, path, (children) => [...children, { move, san, children: [] }]),
        path: [...path, siblings.length],
      }
    : { tree, path: [...path, existing] };
}

export function isMainLine(path: Path): boolean {
  return path.every((index) => index === mainChild);
}

export function deleteVariation(tree: MoveTree, path: Path): PlaceInTree {
  const first = path.findLastIndex((index) => index !== mainChild);
  if (first < 0) {
    return { tree, path };
  }
  const before = path.slice(0, first);
  return {
    tree: updateAt(tree, before, (children) => children.filter((_, index) => index !== path[first])),
    path: before,
  };
}

export function analysisAt(tree: MoveTree, path: Path): Analysis | undefined {
  return (nodesAlong(tree, path).at(-1) ?? tree).analysis;
}

function withAnalysis(tree: MoveTree, path: Path, analysis: Analysis): MoveTree {
  return path.length === 0
    ? { ...tree, analysis }
    : updateAt(tree, path.slice(0, -1), (children) =>
        children.map((child, index) => (index === path.at(-1) ? { ...child, analysis } : child)),
      );
}

export function keepDeepest(tree: MoveTree, path: Path, result: SearchResult): MoveTree {
  const kept = analysisAt(tree, path);
  return kept !== undefined && kept.depth >= result.depth
    ? tree
    : withAnalysis(tree, path, { ...result, searchedMs: kept?.searchedMs ?? 0 });
}

export function markSearched(tree: MoveTree, path: Path, searchedMs: number): MoveTree {
  const kept = analysisAt(tree, path);
  return kept === undefined || kept.searchedMs >= searchedMs ? tree : withAnalysis(tree, path, { ...kept, searchedMs });
}
