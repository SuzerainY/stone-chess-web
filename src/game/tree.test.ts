import { Chess } from "chessops/chess";
import { isNormal } from "chessops/types";
import { parseSquare, parseUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import {
  addMove,
  analysisAt,
  deleteVariation,
  emptyTree,
  endAt,
  isMainLine,
  keepDeepest,
  linesAfter,
  markSearched,
  nodesAlong,
  playFirst,
  type Analysis,
  type MoveNode,
  type MoveTree,
  type Path,
  type PlaceInTree,
} from "./tree";

const e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const d4 = { from: parseSquare("d2"), to: parseSquare("d4") };
const e5 = { from: parseSquare("e7"), to: parseSquare("e5") };
const c5 = { from: parseSquare("c7"), to: parseSquare("c5") };

function sans(tree: MoveTree, path: Path): string[] {
  return nodesAlong(tree, path).map((node) => node.san);
}

const moves = { e4, d4, e5, c5 };

type San = keyof typeof moves;

function add(place: PlaceInTree, ...line: readonly San[]): PlaceInTree {
  return line.reduce((at, san) => addMove(at.tree, at.path, moves[san], san), place);
}

function at(place: PlaceInTree, path: Path): PlaceInTree {
  return { tree: place.tree, path };
}

function outline(children: readonly MoveNode[]): string {
  return children.map(({ san, children: next }) => (next.length === 0 ? san : `${san}(${outline(next)})`)).join(" ");
}

const start: PlaceInTree = { tree: emptyTree(Chess.default()), path: [] };

function searched(depth: number, cp: number): Analysis {
  return { depth, nodes: depth * 100, score: { kind: "cp", cp }, moves: [e4], trace: [], searchedMs: 0 };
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

describe("addMove", () => {
  test("extends the line it is played at the end of", () => {
    const line = add(start, "e4", "e5");
    expect(outline(line.tree.children)).toBe("e4(e5)");
    expect(line.path).toEqual([0, 0]);
  });

  test("adds a new move as a variation after those already there, and leaves the main line first", () => {
    const line = add(start, "e4", "e5");
    const second = add(at(line, [0]), "c5");
    expect(outline(second.tree.children)).toBe("e4(e5 c5)");
    expect(second.path).toEqual([0, 1]);
    const other = add(at(second, []), "d4", "e5");
    expect(outline(other.tree.children)).toBe("e4(e5 c5) d4(e5)");
    expect(other.path).toEqual([1, 0]);
  });

  test("follows a move already in the tree, and gives back the same tree", () => {
    const line = add(at(add(start, "e4", "e5"), []), "d4");
    const followed = add(at(line, []), "e4");
    expect(followed.tree).toBe(line.tree);
    expect(followed.path).toEqual([0]);
    expect(add(at(line, []), "d4").path).toEqual([1]);
  });

  test("leaves the tree it was given unchanged", () => {
    const line = add(start, "e4");
    add(line, "e5");
    expect(outline(line.tree.children)).toBe("e4");
  });
});

describe("deleteVariation", () => {
  const withNested = add(at(add(at(add(start, "e4", "e5"), []), "d4", "e5"), [1]), "c5");

  test("removes the variation from its first move on, wherever in it the path ends, and goes to the move before", () => {
    const line = add(at(add(start, "e4", "e5"), [0]), "c5", "d4");
    const deleted = deleteVariation(line.tree, [0, 1, 0]);
    expect(outline(deleted.tree.children)).toBe("e4(e5)");
    expect(deleted.path).toEqual([0]);
  });

  test("removes only the innermost variation", () => {
    expect(outline(withNested.tree.children)).toBe("e4(e5) d4(e5 c5)");
    const inner = deleteVariation(withNested.tree, [1, 1]);
    expect(outline(inner.tree.children)).toBe("e4(e5) d4(e5)");
    expect(inner.path).toEqual([1]);
    const outer = deleteVariation(inner.tree, [1, 0]);
    expect(outline(outer.tree.children)).toBe("e4(e5)");
    expect(outer.path).toEqual([]);
  });

  test.each([[[]], [[0]], [[0, 0]]])("never removes the main line, at %j", (path: Path) => {
    expect(deleteVariation(withNested.tree, path)).toEqual({ tree: withNested.tree, path });
    expect(isMainLine(path)).toBe(true);
  });

  test("knows a path inside a variation from the main line", () => {
    expect([[1], [1, 0], [0, 1]].map(isMainLine)).toEqual([false, false, false]);
  });
});

describe("keepDeepest", () => {
  const line = add(at(add(start, "e4", "e5"), [0]), "c5");

  test("keeps each position's analysis by itself, the start's included", () => {
    const some = keepDeepest(keepDeepest(line.tree, [0, 1], searched(9, 20)), [], searched(4, 30));
    expect(analysisAt(some, [0, 1])).toEqual(searched(9, 20));
    expect(analysisAt(some, [])).toEqual(searched(4, 30));
    expect([[0], [0, 0]].map((path) => analysisAt(some, path))).toEqual([undefined, undefined]);
    expect(outline(some.children)).toBe("e4(e5 c5)");
  });

  test("replaces it only with a deeper search's", () => {
    const first = keepDeepest(line.tree, [0], searched(9, 20));
    expect(keepDeepest(first, [0], searched(8, 50))).toBe(first);
    expect(keepDeepest(first, [0], searched(9, 50))).toBe(first);
    expect(analysisAt(keepDeepest(first, [0], searched(10, 50)), [0])).toEqual(searched(10, 50));
  });

  test("survives moves added and variations deleted around it", () => {
    const first = keepDeepest(line.tree, [0, 0], searched(9, 20));
    const added = add({ tree: first, path: [0, 0] }, "d4");
    expect(analysisAt(deleteVariation(added.tree, [0, 1]).tree, [0, 0])).toEqual(searched(9, 20));
  });

  test("changes nothing for a position that is no longer in the tree", () => {
    expect(keepDeepest(line.tree, [3], searched(9, 20)).children).toEqual(line.tree.children);
    expect(keepDeepest(line.tree, [3, 0], searched(9, 20))).toBe(line.tree);
  });
});

describe("markSearched", () => {
  const line = keepDeepest(add(start, "e4").tree, [0], searched(9, 20));

  test("keeps the longest time a position was searched for, whatever result replaces another", () => {
    const marked = markSearched(line, [0], 20);
    expect(analysisAt(marked, [0])).toEqual({ ...searched(9, 20), searchedMs: 20 });
    expect(markSearched(marked, [0], 10)).toBe(marked);
    expect(analysisAt(markSearched(marked, [0], 60), [0])?.searchedMs).toBe(60);
    expect(analysisAt(keepDeepest(marked, [0], searched(10, 50)), [0])).toEqual({ ...searched(10, 50), searchedMs: 20 });
  });

  test("marks nothing without a result", () => {
    expect(markSearched(line, [], 20)).toBe(line);
  });
});

describe("a very long line", () => {
  test("is followed, extended, scored and cut without running out of stack", () => {
    const shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"].map((text) => parseUci(text));
    const plies = 20_000;
    let node: MoveNode = { move: e4, san: "e4", children: [] };
    for (let ply = 1; ply < plies; ply += 1) {
      const move = shuffle[ply % shuffle.length];
      node = { move: move !== undefined && isNormal(move) ? move : e4, san: "N", children: [node] };
    }
    const tree: MoveTree = { start: Chess.default(), children: [node] };
    const end = Array.from({ length: plies }, () => 0);
    expect(nodesAlong(tree, end)).toHaveLength(plies);
    expect(linesAfter(tree, []).map((line) => line.length)).toEqual([plies]);
    expect(nodesAlong(endAt(tree, end.slice(1)), end)).toHaveLength(plies - 1);
    const scored = keepDeepest(addMove(tree, end, d4, "d4").tree, end, searched(5, 10));
    expect(analysisAt(scored, end)).toEqual(searched(5, 10));
    const branched = addMove(scored, end.slice(1), d4, "d4");
    expect(deleteVariation(branched.tree, branched.path).path).toHaveLength(plies - 1);
  });
});

describe("a game's end inside its tree", () => {
  const first = add(start, "e4", "e5");
  const branched = add(at(first, [0]), "c5");
  const both = add(at(branched, []), "d4");

  test("cuts every move after the end and keeps the other lines", () => {
    expect(outline(endAt(both.tree, [0]).children)).toBe("e4 d4");
    expect(endAt(both.tree, []).children).toEqual([]);
  });

  test("lists each line that goes on from there, whole", () => {
    const sansOf = (path: Path) => linesAfter(both.tree, path).map((line) => line.map((node) => node.san).join(" "));
    expect(sansOf([0])).toEqual(["e5", "c5"]);
    expect(sansOf([])).toEqual(["e4 e5", "e4 c5", "d4"]);
    expect(sansOf([0, 0])).toEqual([]);
  });
});
