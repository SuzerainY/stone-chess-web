import { Chess } from "chessops/chess";
import { parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import { emptyTree, nodesAlong, playFirst, type MoveTree, type Path } from "./tree";

const e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const d4 = { from: parseSquare("d2"), to: parseSquare("d4") };
const e5 = { from: parseSquare("e7"), to: parseSquare("e5") };
const c5 = { from: parseSquare("c7"), to: parseSquare("c5") };

function sans(tree: MoveTree, path: Path): string[] {
  return nodesAlong(tree, path).map((node) => node.san);
}

describe("playFirst", () => {
  test("builds the line move by move, each first among its siblings", () => {
    const first = playFirst(emptyTree(Chess.default()), [], e4, "e4");
    const second = playFirst(first.tree, first.path, e5, "e5");
    expect(second.path).toEqual([0, 0]);
    expect(sans(second.tree, second.path)).toEqual(["e4", "e5"]);
  });

  test("keeps a taken-back line as a variation after the move that replaced it", () => {
    const played = playFirst(emptyTree(Chess.default()), [], e4, "e4");
    const answered = playFirst(played.tree, played.path, e5, "e5");
    const replaced = playFirst(answered.tree, [0], c5, "c5");
    expect(sans(replaced.tree, replaced.path)).toEqual(["e4", "c5"]);
    expect(replaced.tree.children[0]?.children.map((node) => node.san)).toEqual(["c5", "e5"]);
  });

  test("reuses the node of a move played again, with its continuation", () => {
    const played = playFirst(emptyTree(Chess.default()), [], e4, "e4");
    const answered = playFirst(played.tree, played.path, e5, "e5");
    const other = playFirst(answered.tree, [], d4, "d4");
    const again = playFirst(other.tree, [], e4, "e4");
    expect(again.tree.children.map((node) => node.san)).toEqual(["e4", "d4"]);
    expect(sans(again.tree, [0, 0])).toEqual(["e4", "e5"]);
  });

  test("leaves the tree it was given unchanged", () => {
    const tree = playFirst(emptyTree(Chess.default()), [], e4, "e4").tree;
    playFirst(tree, [0], e5, "e5");
    expect(tree.children[0]?.children).toEqual([]);
  });
});

describe("nodesAlong", () => {
  test("gives no nodes for the empty path", () => {
    const tree = playFirst(emptyTree(Chess.default()), [], e4, "e4").tree;
    expect(nodesAlong(tree, [])).toEqual([]);
  });
});
