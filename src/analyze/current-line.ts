import { nodesAlong, type MoveTree, type Path } from "@/game/tree";

export function currentLine(tree: MoveTree, path: Path): Path {
  const line = [...path];
  let children = nodesAlong(tree, path).at(-1)?.children ?? tree.children;
  while (children[0] !== undefined) {
    line.push(0);
    children = children[0].children;
  }
  return line;
}
