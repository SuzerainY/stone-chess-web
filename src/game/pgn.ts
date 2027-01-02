import type { Chess } from "chessops/chess";
import { INITIAL_FEN, makeFen } from "chessops/fen";
import { ChildNode, makePgn, Node, type PgnNodeData } from "chessops/pgn";

import type { MoveNode, MoveTree } from "./tree";

export type PgnHeaders = readonly (readonly [string, string])[];

type PgnNode = Node<PgnNodeData>;

type Siblings = { readonly nodes: readonly MoveNode[]; readonly parent: PgnNode };

function pgnMoves(
  tree: MoveTree,
  kept: (siblings: readonly MoveNode[]) => readonly MoveNode[],
  variationComments: string[] | undefined,
): PgnNode {
  const root: PgnNode = new Node();
  const pending: Siblings[] = [{ nodes: tree.children, parent: root }];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { nodes, parent } = next;
    parent.children = kept(nodes).map((node, index) => {
      const child = new ChildNode<PgnNodeData>({
        san: node.san,
        startingComments: index === 0 ? undefined : variationComments,
      });
      pending.push({ nodes: node.children, parent: child });
      return child;
    });
  }
  return root;
}

function everyMove(siblings: readonly MoveNode[]): readonly MoveNode[] {
  return siblings;
}

function mainMove(siblings: readonly MoveNode[]): readonly MoveNode[] {
  return siblings.slice(0, 1);
}

function write(headers: PgnHeaders, moves: PgnNode, closingComments: readonly string[] = []): string {
  const comments = [...closingComments];
  const last = [...moves.mainlineNodes()].at(-1);
  if (last === undefined) {
    return makePgn({ headers: new Map(headers), comments, moves });
  }
  last.data.comments = comments;
  return makePgn({ headers: new Map(headers), moves });
}

export function treePgn(
  tree: MoveTree,
  headers: PgnHeaders,
  variationComment: string,
  closingComments: readonly string[] = [],
): string {
  return write(headers, pgnMoves(tree, everyMove, [variationComment]), closingComments);
}

export function mainLinePgn(tree: MoveTree, headers: PgnHeaders): string {
  return write(headers, pgnMoves(tree, mainMove, undefined));
}

const startTags: readonly string[] = ["SetUp", "FEN"];

function startHeaders(start: Chess): PgnHeaders {
  const fen = makeFen(start.toSetup());
  return fen === INITIAL_FEN
    ? []
    : [
        ["SetUp", "1"],
        ["FEN", fen],
      ];
}

export function analysisPgn(tree: MoveTree, imported: PgnHeaders, annotator: string): string {
  const kept = imported.filter(([name]) => !startTags.includes(name) && name !== "Annotator");
  const headers: PgnHeaders = [...kept, ["Annotator", annotator], ...startHeaders(tree.start)];
  return write(headers, pgnMoves(tree, everyMove, undefined));
}
