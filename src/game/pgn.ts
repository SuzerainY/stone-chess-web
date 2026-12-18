import { ChildNode, makePgn, Node, type PgnNodeData } from "chessops/pgn";

import type { MoveNode, MoveTree } from "./tree";

export type PgnHeaders = readonly (readonly [string, string])[];

function pgnNode(node: MoveNode, startingComments: string[] | undefined, children: ChildNode<PgnNodeData>[]) {
  const pgn = new ChildNode<PgnNodeData>({ san: node.san, startingComments });
  pgn.children = children;
  return pgn;
}

function withVariations(nodes: readonly MoveNode[], variationComment: string): ChildNode<PgnNodeData>[] {
  return nodes.map((node, index) =>
    pgnNode(node, index === 0 ? undefined : [variationComment], withVariations(node.children, variationComment)),
  );
}

function mainLineOnly(nodes: readonly MoveNode[]): ChildNode<PgnNodeData>[] {
  return nodes.slice(0, 1).map((node) => pgnNode(node, undefined, mainLineOnly(node.children)));
}

function write(headers: PgnHeaders, children: ChildNode<PgnNodeData>[]): string {
  const moves = new Node<PgnNodeData>();
  moves.children = children;
  return makePgn({ headers: new Map(headers), moves });
}

export function treePgn(tree: MoveTree, headers: PgnHeaders, variationComment: string): string {
  return write(headers, withVariations(tree.children, variationComment));
}

export function mainLinePgn(tree: MoveTree, headers: PgnHeaders): string {
  return write(headers, mainLineOnly(tree.children));
}
