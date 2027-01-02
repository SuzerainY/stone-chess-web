import { describe, expect, test } from "vitest";

import { importText, type ImportedGame } from "./import";
import type { MoveNode } from "./tree";

function imported(text: string): ImportedGame {
  const result = importText(text);
  if (result.kind === "error") {
    throw new Error(`import failed: ${result.problem}`);
  }
  return result.game;
}

function mainLine(game: ImportedGame): string {
  const sans: string[] = [];
  let children: readonly MoveNode[] = game.tree.children;
  for (let node = children[0]; node !== undefined; node = children[0]) {
    sans.push(node.san);
    children = node.children;
  }
  return sans.join(" ");
}

function after(fen: string, moves: string): ImportedGame {
  return imported(`[FEN "${fen}"]\n\n${moves}`);
}

const captures = "4k3/8/8/8/8/2p5/1P1B4/4K3 w - - 0 1";
const quiet = "4k3/8/8/8/8/8/1P1B4/4K3 w - - 0 1";
const promotions = "3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1";

describe("a move written with a letter English notation doesn't use", () => {
  test.each([
    ["1. Sf3 d5", "Sf3"],
    ["1.Sf3 d5", "Sf3"],
    ["1. Cf3 d5", "Cf3"],
    ["1. Кf3 d5", "Кf3"],
    ["1. nf3 d5", "nf3"],
    ["1. pe4 d5", "pe4"],
    ["1. Sg1-f3 d5", "Sg1-f3"],
    ["1. Sgf3 d5", "Sgf3"],
    ["1. bb4 d5", "bb4"],
    ["1. N:f3 d5", "N:f3"],
  ])("ends its line, and is reported as written: %s", (text, written) => {
    const game = imported(text);
    expect(game.tree.children).toEqual([]);
    expect(game.illegalMoves).toEqual([{ number: 1, turn: "white", text: written, inVariation: false }]);
    expect(game.droppedNotes).toBe(false);
  });

  test("ends only its own variation", () => {
    const game = imported("1. e4 e5 (1... c5 2. Sf3+ d6) 2. Nf3 {good} Nc6 3. Lb5 a6");
    expect(mainLine(game)).toBe("e4 e5 Nf3 Nc6");
    expect(game.illegalMoves).toEqual([
      { number: 3, turn: "white", text: "Lb5", inVariation: false },
      { number: 2, turn: "white", text: "Sf3+", inVariation: true },
    ]);
  });

  test("is not looked for in tags or comments", () => {
    const game = imported('[White "Sf3"]\n[Black "Lb5 Sc6"]\n% Sf3\n\n1. e4 {Sf3\nLb5} e5 ; Sc6\n2. Nf3 *');
    expect(mainLine(game)).toBe("e4 e5 Nf3");
    expect(game.headers).toContainEqual(["Black", "Lb5 Sc6"]);
    expect(game.illegalMoves).toEqual([]);
  });
});

describe("moves as people write them", () => {
  test.each([
    ["1. b4", "b4"],
    ["1. Pe4 Pe5", "e4 e5"],
    ["1. e2-e4 e7-e5 2. Ng1-f3", "e4 e5 Nf3"],
    ["1.Nf3 Nf6 2.Nc3", "Nf3 Nf6 Nc3"],
    ["1. ♘f3 ♞f6 2. ♙e4 ♞︎xe4", "Nf3 Nf6 e4 Nxe4"],
    ["1. f3 e5 2. g4 Qh4# 0-1", "f3 e5 g4 Qh4#"],
    ["1. f3 e5 2. g4 Qh4++", "f3 e5 g4 Qh4#"],
    ["1. e4!? d5?! 2. ed5!! Qxd5 $1", "e4 d5 exd5 Qxd5"],
    ["1. e4 a6 2. e5 d5 3. exd6 e.p. cxd6", "e4 a6 e5 d5 exd6 cxd6"],
    ["1. e4 a6 2. e5 d5 3. exd6e.p. cxd6", "e4 a6 e5 d5 exd6 cxd6"],
  ])("are read: %s", (text, line) => {
    expect(mainLine(imported(text))).toBe(line);
  });

  test("tell a pawn on the b-file from a bishop", () => {
    expect(mainLine(after(captures, "1. bxc3"))).toBe("bxc3");
    expect(mainLine(after(captures, "1. Bxc3"))).toBe("Bxc3");
    expect(mainLine(after(quiet, "1. b4"))).toBe("b4");
    expect(mainLine(after(quiet, "1. Bb4"))).toBe("Bb4");
  });

  test.each([
    ["e8=Q+", "e8=Q+"],
    ["e8Q", "e8=Q+"],
    ["e8=Q", "e8=Q+"],
    ["exd8=Q+", "exd8=Q+"],
    ["exd8N", "exd8=N"],
    ["exd8=R#!", "exd8=R+"],
  ])("promote: %s", (written, san) => {
    expect(mainLine(after(promotions, `1. ${written}`))).toBe(san);
  });
});

describe("a comment to the end of the line", () => {
  test.each(["1. e4 ; best by test\ne5", "1. e4 ;\r\ne5", "1. e4 ; a } brace and a { brace\ne5", "1. e4 ; not } d5\ne5", "1. e4 e5 ; Sf3"])(
    "is dropped, and reported: %j",
    (text) => {
      const game = imported(text);
      expect(mainLine(game)).toBe("e4 e5");
      expect(game).toMatchObject({ droppedNotes: true, illegalMoves: [], moreGames: false });
    },
  );

  test("is reported only for the game it is in", () => {
    const game = imported("1. e4 e5 *\n\n1. d4 ; later\nd5 *");
    expect(game).toMatchObject({ droppedNotes: false, moreGames: true });
  });

  test("is not a semicolon in a tag or a comment", () => {
    expect(imported('[Event "a; b"]\n\n1. e4 e5').droppedNotes).toBe(false);
    expect(imported('[Event "a; b"]\n\n1. e4 e5').headers).toEqual([["Event", "a; b"]]);
  });
});
