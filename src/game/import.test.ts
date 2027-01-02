import { Chess } from "chessops/chess";
import { INITIAL_FEN, makeFen, parseFen } from "chessops/fen";
import { describe, expect, test } from "vitest";

import { importText, type ImportedGame } from "./import";
import { replay, ruleEnd } from "./rules";
import { nodesAlong, type MoveNode } from "./tree";

function imported(text: string): ImportedGame {
  const result = importText(text);
  if (result.kind === "error") {
    throw new Error(`import failed: ${result.problem}`);
  }
  return result.game;
}

function outline(children: readonly MoveNode[]): string {
  return children.map(({ san, children: next }) => (next.length === 0 ? san : `${san}(${outline(next)})`)).join(" ");
}

function moves(text: string): string {
  return outline(imported(text).tree.children);
}

function startFen(text: string): string {
  return makeFen(imported(text).tree.start.toSetup());
}

function mainLineEnd(game: ImportedGame) {
  const nodes = nodesAlong(game.tree, Array.from({ length: 1_000 }, () => 0));
  return ruleEnd(
    replay(
      game.tree.start,
      nodes.map((node) => node.move),
    ),
  );
}

describe("the number of plies played", () => {
  test("is the length of the game's own line, not of its variations", () => {
    expect(imported("1. e4 e5 (1... c5 2. Nf3 d6 3. d4) 2. Nf3 *").playedPlies).toBe(3);
    expect(imported('[White "Stone"]\n\n*').playedPlies).toBe(0);
  });

  test("leaves out an engine line that repeats the last move and goes on", () => {
    const game = imported(
      "1. e4 { [%clk 0:05:00] } 1... e5 { [%eval 0.2,20] } ( 1... e5 2. Nf3 Nc6 3. Bc4 { [%eval 0.21,20] } ) *",
    );
    expect(outline(game.tree.children)).toBe("e4(e5(Nf3(Nc6(Bc4))))");
    expect(game.playedPlies).toBe(2);
  });

  test("stops before an illegal move, even when a variation takes its place", () => {
    const game = imported("1. e4 e5 2. Ke3 (2. Nf3 Nc6) 2... d6 *");
    expect(outline(game.tree.children)).toBe("e4(e5(Nf3(Nc6)))");
    expect(game.playedPlies).toBe(2);
  });

  test("is 0 when the first move is illegal, and for a FEN", () => {
    expect(imported("1. Ke2 (1. e4 e5) *").playedPlies).toBe(0);
    expect(imported(INITIAL_FEN).playedPlies).toBe(0);
  });
});

describe("importing a PGN", () => {
  test("keeps the headers, the main line and every variation in order", () => {
    const game = imported(
      '[Event "Casual"]\n[White "A \\"quoted\\" name"]\n\n1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6) 2... d6) (1... e6) 2. Nf3 *\n',
    );
    expect(game.headers).toEqual([
      ["Event", "Casual"],
      ["White", 'A "quoted" name'],
    ]);
    expect(outline(game.tree.children)).toBe("e4(e5(Nf3) c5(Nf3(d6) Nc3(Nc6)) e6)");
    expect(game).toMatchObject({ illegalMoves: [], droppedNotes: false, moreGames: false });
  });

  test("reads moves without headers, move numbers or line ends the standard asks for", () => {
    expect(moves("e4 e5\r\nNf3 Nc6")).toBe("e4(e5(Nf3(Nc6)))");
    expect(moves("\ufeff1.e4 e5")).toBe("e4(e5)");
  });

  test("writes each move in standard notation", () => {
    expect(moves("1. e2e4 f7f5 2. Qd1h5 *")).toBe("e4(f5(Qh5+))");
    expect(moves("1. f3 e5 2. g4 Qh4")).toBe("f3(e5(g4(Qh4#)))");
  });

  test("castles by 0-0 and O-O alike, as the king's move", () => {
    const fen = '[FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"]\n\n';
    const game = imported(`${fen}1. 0-0 0-0-0`);
    expect(outline(game.tree.children)).toBe("O-O(O-O-O)");
    expect(nodesAlong(game.tree, [0, 0]).map((node) => node.move)).toEqual([
      { from: 4, to: 6 },
      { from: 60, to: 58 },
    ]);
    expect(moves(`${fen}1. O-O O-O-O`)).toBe("O-O(O-O-O)");
  });

  test("keeps underpromotion and en passant", () => {
    expect(moves('[FEN "8/P6k/8/8/8/8/8/K7 w - - 0 1"]\n\n1. a8=N')).toBe("a8=N");
    expect(moves("1. e4 a6 2. e5 d5 3. exd6")).toBe("e4(a6(e5(d5(exd6))))");
  });

  test("starts from the FEN tag, with or without SetUp", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 3 40";
    expect(startFen(`[SetUp "1"]\n[FEN "${fen}"]\n\n40... Kd7 *`)).toBe(fen);
    expect(startFen(`[FEN "${fen}"]\n\n40... Kd7 *`)).toBe(fen);
  });

  test.each(["1. e4 {good} e5", "1. e4 $1 e5", "1. e4! e5", "{ before } 1. e4 e5", "1. e4 e5 ({ or } 1... c5)"])(
    "drops comments and NAGs, and says so: %s",
    (text) => {
      const game = imported(text);
      expect(game.droppedNotes).toBe(true);
      expect(outline(game.tree.children)).toMatch(/^e4\(e5( c5)?\)$/);
    },
  );

  test("takes the first of several games, and says so", () => {
    const game = imported('[Event "1"]\n\n1. e4 *\n\n[Event "2"]\n\n1. d4 *\n');
    expect(outline(game.tree.children)).toBe("e4");
    expect(game.moreGames).toBe(true);
  });

  test("looks past text around the game", () => {
    const game = imported("My best win:\n\n1. e4 e5 1-0\n\nWhat do you think?\n");
    expect(outline(game.tree.children)).toBe("e4(e5)");
    expect(game.moreGames).toBe(false);
  });

  test("accepts headers without moves", () => {
    expect(imported('[Event "Not started"]\n\n*').tree.children).toEqual([]);
  });

  test("merges a variation that repeats the move beside it", () => {
    expect(moves("1. e4 (1. e4 c5) 1... e5 (1... e5 2. d4) 2. Nf3")).toBe("e4(e5(Nf3 d4) c5)");
  });

  test("keeps every move after a threefold repetition and past the 50-move mark", () => {
    const shuffle = ["Nf3 Nf6 Ng1 Ng8", "Nf3 Nf6 Ng1 Ng8"].join(" ");
    const repeated = imported(`${shuffle} e4`);
    expect(mainLineEnd(imported(shuffle))).toMatchObject({ reason: "threefold" });
    expect(nodesAlong(repeated.tree, Array(9).fill(0)).at(-1)?.san).toBe("e4");
    const late = imported('[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 99 90"]\n\n90. Kd1 Kd7 91. e4');
    expect(outline(late.tree.children)).toBe("Kd1(Kd7(e4))");
  });
});

describe("an illegal move in a PGN", () => {
  test("ends the main line there, and says where", () => {
    const game = imported("1. e4 e5 2. Ke3 Nc6 3. Nf3");
    expect(outline(game.tree.children)).toBe("e4(e5)");
    expect(game.illegalMoves).toEqual([{ number: 2, turn: "white", text: "Ke3", inVariation: false }]);
  });

  test("ends only its own variation, and keeps the rest", () => {
    const game = imported("1. e4 e5 (1... c5 2. Nf3 Qxh2 3. d4) (1... e6) 2. Nf3 Nc6");
    expect(outline(game.tree.children)).toBe("e4(e5(Nf3(Nc6)) c5(Nf3) e6)");
    expect(game.illegalMoves).toEqual([{ number: 2, turn: "black", text: "Qxh2", inVariation: true }]);
  });

  test("leaves a legal variation beside it as the line that goes on", () => {
    const game = imported("1. e4 e5 2. Ke3 (2. Nf3 Nc6)");
    expect(outline(game.tree.children)).toBe("e4(e5(Nf3(Nc6)))");
    expect(game.illegalMoves).toHaveLength(1);
  });

  test.each(["1. e4 --", "1. e4 Z0", "1. e4 N@f6"])("is also a null move or a drop: %s", (text) => {
    expect(imported(text).illegalMoves).toMatchObject([{ number: 1, turn: "black" }]);
  });

  test("lists the main line's before the variations'", () => {
    const game = imported("1. e4 (1. d4 Ke4) 1... Ke5");
    expect(game.illegalMoves.map((move) => move.inVariation)).toEqual([false, true]);
  });
});

describe("importing a FEN", () => {
  test("starts an empty tree at the position", () => {
    const fen = "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 7 20";
    expect(startFen(`  ${fen}\n`)).toBe(fen);
    expect(imported(fen)).toMatchObject({ headers: [], illegalMoves: [], droppedNotes: false, moreGames: false });
  });

  test.each([
    ["7k/7P/8/4K3/8/3B4/8/8 w - - 9 113", undefined],
    ["8/8/3Q4/2r5/8/2k5/4K3/8 b - - 0 80", undefined],
    ["7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", "stalemate"],
    ["R5k1/5ppp/8/8/8/8/8/6K1 b - - 1 1", "checkmate"],
  ])("accepts %s, finished or not", (fen, reason) => {
    expect(startFen(fen)).toBe(fen);
    expect(mainLineEnd(imported(fen))?.reason).toBe(reason);
  });

  test("keeps an en passant square only where a capture is legal", () => {
    const placed = "rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq";
    expect(startFen(`${placed} e3 0 3`)).toBe(`${placed} e3 0 3`);
    expect(startFen("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1")).toMatch(/ KQkq - 0 1$/);
    const pinned = "8/8/8/8/k2pP2R/8/8/4K3 b - e3 0 1";
    expect(startFen(pinned)).toMatch(/ - - 0 1$/);
  });
});

describe("a refused paste", () => {
  test.each([
    ["", "noGame"],
    ["hello world", "noGame"],
    ["8/8/8/8 w - - 0 1", "format"],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1", "format"],
    ["4k3/8/8/8/8/8/4R3/4K3 w - - 0 1", "illegal"],
    ["rk5r/8/8/8/8/8/8/RK5R w KQkq - 0 1", "chess960"],
    ['[FEN "nonsense"]\n\n1. e4', "format"],
    ['[FEN "8/8/8/8/8/8/8/8 w - - 0 1"]\n\n1. e4', "illegal"],
    ['[FEN "bqnrkbrn/pppppppp/8/8/8/8/PPPPPPPP/BQNRKBRN w KQkq - 0 1"]\n\n1. e4', "chess960"],
    ['[Variant "Chess960"]\n\n1. e4', "chess960"],
    ['[Variant "Fischerandom"]\n\n1. e4', "chess960"],
    ['[Variant "Crazyhouse"]\n\n1. e4', "variant"],
    ['[Variant "Duck"]\n\n1. e4', "variant"],
  ])("gives its problem: %j is %s", (text, problem) => {
    expect(importText(text)).toEqual({ kind: "error", problem });
  });

  test.each(["Standard", "From Position"])("is not one of standard chess named in the Variant tag: %s", (variant) => {
    expect(moves(`[Variant "${variant}"]\n\n1. e4`)).toBe("e4");
  });

  test("never comes from the standard start's own FEN", () => {
    expect(startFen(INITIAL_FEN)).toBe(makeFen(Chess.fromSetup(parseFen(INITIAL_FEN).unwrap()).unwrap().toSetup()));
  });
});
