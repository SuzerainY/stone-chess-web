import { Chess } from "chessops/chess";
import { makeFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { seededRandom } from "@/play/random";

import { importText, longestPaste, type Import, type ImportedGame } from "./import";
import { legalMoves, legalUciMove } from "./moves";
import { analysisPgn, treePgn, type PgnHeaders } from "./pgn";
import { replay } from "./rules";
import { parsePosition } from "./start";
import { addMove, deleteVariation, emptyTree, nodesAlong, type MoveNode, type MoveTree, type Path } from "./tree";

type Random = () => number;

const annotator = "Stone v0.0.0 (browser)";

const starts = [
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
  "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 b - - 97 60",
  "4k3/P6P/8/8/8/8/p6p/4K3 b - - 3 40",
];

function pick<T>(items: readonly T[], random: Random): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) {
    throw new Error("nothing to pick from");
  }
  return item;
}

function startAt(fen: string): Chess {
  const parsed = parsePosition(fen);
  if (parsed.kind === "error") {
    throw new Error(`bad test position ${fen}`);
  }
  return parsed.position;
}

function randomTree(random: Random, moves: number): MoveTree {
  let tree = emptyTree(startAt(pick(starts, random)));
  let path: Path = [];
  for (let played = 0; played < moves; played += 1) {
    const line = nodesAlong(tree, path).map((node) => node.move);
    const { current } = replay(tree.start, line);
    const choices = legalMoves(current);
    if (choices.length === 0 || random() < 0.2) {
      path = path.slice(0, Math.floor(random() * path.length));
      continue;
    }
    const move = pick(choices, random);
    ({ tree, path } = addMove(tree, path, move, makeSan(current, move)));
  }
  return tree;
}

function linesOf(tree: MoveTree): string[] {
  const lines: string[] = [];
  const pending: { readonly children: readonly MoveNode[]; readonly line: string }[] = [
    { children: tree.children, line: makeFen(tree.start.toSetup()) },
  ];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    for (const node of next.children) {
      const line = `${next.line} ${makeUci(node.move)} ${node.san}`;
      lines.push(line);
      pending.push({ children: node.children, line });
    }
  }
  return lines;
}

function gameOf(result: Import): ImportedGame {
  if (result.kind === "error") {
    throw new Error(`import failed: ${result.problem}`);
  }
  return result.game;
}

function expectLegalTree(tree: MoveTree) {
  const pending: { readonly children: readonly MoveNode[]; readonly position: Chess }[] = [
    { children: tree.children, position: tree.start },
  ];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { children, position } = next;
    const texts = children.map((node) => makeUci(node.move));
    expect(new Set(texts).size).toBe(texts.length);
    for (const node of children) {
      expect(legalUciMove(position, makeUci(node.move))).toBeDefined();
      expect(node.san).toBe(makeSan(position, node.move));
      const after = position.clone();
      after.play(node.move);
      pending.push({ children: node.children, position: after });
    }
  }
}

function mutate(text: string, random: Random): string {
  const at = Math.floor(random() * text.length);
  const end = at + Math.floor(random() * 12);
  const edits = [
    () => text.slice(0, at) + text.slice(end),
    () => text.slice(0, at) + pick([..."(){};$*[]\"\\/%\n -@?!0Oo1=+#xKQRBNabch8"], random) + text.slice(at),
    () => text.slice(0, end) + text.slice(at),
    () => text.slice(at) + text.slice(0, at),
  ];
  return pick(edits, random)();
}

const scraps = [
  "1.", "1...", "e4", "e5", "Nf3", "Nc6", "O-O", "0-0-0", "exd5", "e8=Q", "--", "@@@@", "P@e4", "(", ")", "{", "}", ";",
  "$1", "$9999", "!?", "*", "1-0", "\n", "\n\n", "%", '[Event "x"]', '[FEN "', '"]', "[", "]", '"', "\\", "\u0000", "\ud800", "♞", "Sf3", "Lb5", "bb4", "N:f3", "\u0000unread ", "; x\n",
  "8/8/8/8/8/8/8/8 w - - 0 1", '[Variant "Chess960"]', "constructor", "__proto__",
];

describe("importText on random input", () => {
  test("gives back the tree and headers that analysisPgn wrote", () => {
    const random = seededRandom(1);
    const headers: PgnHeaders = [
      ["Event", 'A "quoted" \\ name]'],
      ["Result", "1/2-1/2"],
    ];
    for (let round = 0; round < 150; round += 1) {
      const tree = randomTree(random, 60);
      const pgn = analysisPgn(tree, headers, annotator);
      const game = gameOf(importText(pgn));
      expect(linesOf(game.tree)).toEqual(linesOf(tree));
      expect(game).toMatchObject({ illegalMoves: [], droppedNotes: false, moreGames: false });
      expect(game.headers.slice(0, 3)).toEqual([...headers, ["Annotator", annotator]]);
      expect(analysisPgn(game.tree, game.headers, annotator)).toBe(pgn);
    }
  });

  test("gives back the tree of a game Play wrote, its comments reported", () => {
    const random = seededRandom(2);
    for (let round = 0; round < 50; round += 1) {
      const tree = randomTree(random, 30);
      const fen = makeFen(tree.start.toSetup());
      const game = gameOf(importText(treePgn(tree, [["FEN", fen]], "Taken back")));
      expect(linesOf(game.tree)).toEqual(linesOf(tree));
    }
  });

  test("never throws on a damaged PGN, and never keeps an illegal move", () => {
    const random = seededRandom(3);
    for (let round = 0; round < 400; round += 1) {
      let text = analysisPgn(randomTree(random, 25), [["Event", "x"]], annotator);
      for (let edit = 0; edit < 1 + random() * 6; edit += 1) {
        text = mutate(text, random);
      }
      const result = importText(text);
      if (result.kind === "ok") {
        expectLegalTree(result.game.tree);
      }
    }
  });

  test("never throws on scraps of PGN and FEN in any order", () => {
    const random = seededRandom(4);
    for (let round = 0; round < 3_000; round += 1) {
      const text = Array.from({ length: random() * 40 }, () => pick(scraps, random)).join(pick(["", " "], random));
      const result = importText(text);
      if (result.kind === "ok") {
        expectLegalTree(result.game.tree);
      }
    }
  });
});

function filled(pattern: string): string {
  return pattern.repeat(Math.ceil(longestPaste / pattern.length)).slice(0, longestPaste);
}

describe("importText on hostile input", () => {
  const limitMs = 4_000;

  test.each([
    ["open parentheses", "("],
    ["ever deeper variations", "(1. e4 "],
    ["ever deeper variations of one line", "Nf3 (Nc3 Nf6 "],
    ["empty comments", "{}"],
    ["one unclosed comment", "{ x"],
    ["NAGs", "$1"],
    ["backslashes in a tag", '[A "\\\\'],
    ["quotes in a tag", '[A "" '],
    ["tags on one line", '[A "b"]'],
    ["spaces", " a"],
    ["ranks", "8/"],
    ["digits", "88888888"],
    ["tiny games", "1. e4 *\n\n"],
    ["illegal moves", "Ke8 "],
    ["one long word", "S"],
    ["long words before squares", "SSSSSSSSSSf3"],
    ["moves in another language", "Sf3 "],
    ["line comments", ";\n"],
    ["figurines", "♘"],
    ["colons", ":"],
    ["moves that go back and forth", "Nf3 Nf6 Ng1 Ng8 "],
  ])(
    "answers in time to a full paste of %s",
    (_name, pattern) => {
      const result = importText(filled(pattern));
      expect(["ok", "error"]).toContain(result.kind);
    },
    limitMs,
  );

  test("refuses a paste over the limit without parsing it, and a game over the parser's budget", () => {
    expect(importText(`1. e4 ${" ".repeat(longestPaste)}`)).toEqual({ kind: "error", problem: "tooLarge" });
    expect(importText("Nf3 Nf6 Ng1 Ng8 ".repeat(3_000))).toEqual({ kind: "error", problem: "tooLarge" });
  });

  test("keeps the first game when a later one goes over the parser's budget, even inside a comment", () => {
    for (const rest of ["Nf3 Nf6 Ng1 Ng8 ".repeat(3_000), "{}".repeat(20_000), `{ ${"x".repeat(999_980)}`]) {
      const game = gameOf(importText(`1. e4 e5 *\n\n${rest}`));
      expect(game.tree.children[0]?.children[0]?.san).toBe("e5");
      expect(game.moreGames).toBe(true);
    }
  });

  test(
    "takes a game of 9,000 plies through import, editing and export without running out of stack",
    () => {
      const text = "Nf3 Nf6 Ng1 Ng8 ".repeat(2_250);
      const game = gameOf(importText(text));
      const end = Array.from({ length: 9_000 }, () => 0);
      expect(nodesAlong(game.tree, end)).toHaveLength(9_000);
      const move = { from: 12, to: 28 };
      const grown = addMove(game.tree, end.slice(1), move, "e4");
      expect(deleteVariation(grown.tree, grown.path).path).toHaveLength(8_999);
      expect(analysisPgn(game.tree, [], annotator).split("Nf3")).toHaveLength(2_251);
      expect(treePgn(game.tree, [], "Taken back").split("Nf3")).toHaveLength(2_251);
    },
    limitMs,
  );

  test(
    "takes thousands of nested variations",
    () => {
      const game = gameOf(importText("Nf3 (Nc3 Nf6 ".repeat(2_000)));
      expect(game.tree.children.length).toBeGreaterThan(1);
      expectLegalTree(game.tree);
    },
    limitMs,
  );
});
