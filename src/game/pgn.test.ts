import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal } from "chessops/types";
import { describe, expect, test } from "vitest";

import { analysisPgn, mainLinePgn, treePgn } from "./pgn";
import { replay } from "./rules";
import { emptyTree, nodesAlong, playFirst, type MoveTree, type Path } from "./tree";

function play(tree: MoveTree, path: Path, sans: readonly string[]): { tree: MoveTree; path: Path } {
  const position = replay(
    tree.start,
    nodesAlong(tree, path).map((node) => node.move),
  ).current.clone();
  return sans.reduce(
    (state, san) => {
      const move = parseSan(position, san);
      if (move === undefined || !isNormal(move)) {
        throw new Error(`illegal test move ${san}`);
      }
      position.play(move);
      return playFirst(state.tree, state.path, move, san);
    },
    { tree, path },
  );
}

const headers = [
  ["Event", "Test"],
  ["Result", "1-0"],
] as const;

describe("treePgn", () => {
  test("writes the main line with move numbers and the result", () => {
    const game = play(emptyTree(Chess.default()), [], ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"]);
    expect(treePgn(game.tree, headers, "Taken back")).toBe(
      '[Event "Test"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0\n',
    );
  });

  test("keeps a taken-back move as a commented variation", () => {
    const first = play(emptyTree(Chess.default()), [], ["e4", "e5", "Nf3"]);
    const replaced = play(first.tree, [0, 0], ["Bc4", "Nf6"]);
    expect(treePgn(replaced.tree, headers, "Taken back")).toBe(
      '[Event "Test"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 ( { Taken back } 2. Nf3 ) 2... Nf6 1-0\n',
    );
  });

  test("numbers the moves from a set-up position with Black to move", () => {
    const start = Chess.fromSetup(parseFen("4k3/8/8/8/8/8/4P3/4K3 b - - 0 40").unwrap()).unwrap();
    const game = play(emptyTree(start), [], ["Kd7", "e4"]);
    const fenHeaders = [
      ["SetUp", "1"],
      ["FEN", "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40"],
    ] as const;
    expect(treePgn(game.tree, fenHeaders, "Taken back")).toBe(
      '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40"]\n\n40... Kd7 41. e4 *\n',
    );
  });
});

describe("mainLinePgn", () => {
  test("leaves out every variation", () => {
    const first = play(emptyTree(Chess.default()), [], ["e4", "e5", "Nf3"]);
    const replaced = play(first.tree, [0, 0], ["Bc4"]);
    expect(mainLinePgn(replaced.tree, [])).toBe("1. e4 e5 2. Bc4 *\n");
  });
});

describe("analysisPgn", () => {
  const annotator = "Stone v2.0.0 (browser)";

  test("writes the variations without comments, after the imported headers and the annotator", () => {
    const first = play(emptyTree(Chess.default()), [], ["e4", "e5", "Nf3"]);
    const replaced = play(first.tree, [0, 0], ["Bc4"]);
    const imported = [...headers, ["Annotator", "Someone"]] as const;
    expect(analysisPgn(replaced.tree, imported, annotator)).toBe(
      '[Event "Test"]\n[Result "1-0"]\n[Annotator "Stone v2.0.0 (browser)"]\n\n1. e4 e5 2. Bc4 ( 2. Nf3 ) 1-0\n',
    );
  });

  test("writes the tree's own start, whatever the imported headers said", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40";
    const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
    const imported = [["FEN", "4k3/8/8/8/8/8/4P3/4K3 b - e3 0 40"]] as const;
    expect(analysisPgn(emptyTree(start), imported, annotator)).toContain(`[SetUp "1"]\n[FEN "${fen}"]\n`);
    expect(analysisPgn(emptyTree(Chess.default()), imported, annotator)).not.toContain("FEN");
  });
});
