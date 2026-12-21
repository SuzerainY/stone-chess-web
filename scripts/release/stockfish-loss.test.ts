import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";

import { parseGameTokens, type SetGame } from "./positions";
import {
  judgeMove,
  lossCp,
  lossText,
  needsRescore,
  scoreText,
  stockfishGo,
  stockfishScores,
  type StockfishScores,
} from "./stockfish-loss";
import { startUci, type SearchLines, type UciEngine } from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));
const stockfishOptions = ["option name Threads type spin default 1 min 1 max 1024"];
const scholarLine = "startpos moves e2e4 e7e5 f1c4 b8c6 d1h5";

function cp(value: number): Score {
  return { kind: "cp", cp: value };
}

function mate(moves: number): Score {
  return { kind: "mate", moves };
}

function gameAt(tokens: string): SetGame {
  const parsed = parseGameTokens(tokens.split(" "));
  if (parsed.kind !== "ok") {
    throw new Error(`test line ${tokens}: ${parsed.problem}`);
  }
  return parsed.game;
}

function answering(lines: SearchLines): UciEngine {
  return {
    name: "Scripted",
    setOption: () => Promise.resolve(),
    newGame: () => Promise.resolve(),
    search: () => Promise.resolve(lines),
    close: () => Promise.resolve(),
  };
}

const e2e4 = { from: 12, to: 28 };

describe("lossCp, for mate scores first", () => {
  test.each([
    [cp(30), mate(-1)],
    [cp(-900), mate(-12)],
    [mate(-3), mate(-5)],
    [mate(2), mate(0)],
  ])("counts a move Stockfish scores as mated, against %o, as an infinite loss: %o", (best, move) => {
    expect(lossCp(best, move)).toBe(Infinity);
  });

  test.each([
    [cp(35), cp(-20), 55],
    [cp(-40), cp(-40), 0],
    [mate(3), mate(5), 2],
    [mate(2), cp(400), 99_998 - 400],
    [cp(20), mate(4), 20 - 99_996],
  ])("takes best %o minus move %o: %f", (best, move, loss) => {
    expect(lossCp(best, move)).toBe(loss);
  });
});

describe("needsRescore", () => {
  test.each([
    [50, [60], true],
    [70, [60], true],
    [49, [60], false],
    [71, [60], false],
    [5, [15, 40], true],
    [27, [15, 40], false],
    [30, [15, 40], true],
    [Infinity, [15, 40], false],
  ])("rescores a loss of %f near the lines %j: %s", (loss, lines, rescore) => {
    expect(needsRescore(loss, lines)).toBe(rescore);
  });
});

describe("stockfishScores", () => {
  test("searches with searchmoves for one move, and without for the best", () => {
    expect(stockfishGo(1_000_000, "g8f6")).toBe("go nodes 1000000 searchmoves g8f6");
    expect(stockfishGo(1_000_000, undefined)).toBe("go nodes 1000000");
  });

  test("reads a mate against the mover as a mate, never as no score", async () => {
    const stockfish = await startUci(process.execPath, [
      fakeEngine,
      JSON.stringify({ options: stockfishOptions, scores: [["searchmoves g8f6", "mate -1"]] }),
    ]);
    const score = stockfishScores(stockfish);
    const scholar = gameAt(scholarLine);
    const scores = [await score(scholar, "g8f6", 1_000_000), await score(scholar, undefined, 1_000_000)];
    await stockfish.close();
    expect(scores).toEqual([mate(-1), cp(17)]);
  });

  test("asks Stockfish once for each position, move and node count", async () => {
    const searches: string[] = [];
    const scripted = answering({ info: ["info depth 9 score cp 12"], bestmove: "bestmove e2e4" });
    const counting: UciEngine = {
      ...scripted,
      search: (position, go) => {
        searches.push(go);
        return scripted.search(position, go);
      },
    };
    const score = stockfishScores(counting);
    const game = gameAt("startpos");
    await score(game, "e2e4", 1_000_000);
    await score(game, "e2e4", 1_000_000);
    await score(game, "e2e4", 4_000_000);
    expect(searches).toEqual(["go nodes 1000000 searchmoves e2e4", "go nodes 4000000 searchmoves e2e4"]);
  });

  test("refuses a search with no exact score", async () => {
    const score = stockfishScores(answering({ info: ["info depth 9 score cp 12 upperbound"], bestmove: "bestmove a" }));
    await expect(score(gameAt("startpos"), undefined, 1_000_000)).rejects.toThrow(/no exact score/);
  });
});

describe("judgeMove", () => {
  function scoresBy(table: Readonly<Record<string, Score>>): StockfishScores {
    return (_game, searchmove, nodes) => Promise.resolve(table[`${searchmove ?? "best"} ${nodes}`] ?? cp(0));
  }

  test("decides a loss near a line on a rescore of both moves at 4x nodes, keeping the first", async () => {
    const score = scoresBy({
      "best 1000000": cp(60),
      "e2e4 1000000": cp(5),
      "best 4000000": cp(70),
      "e2e4 4000000": cp(-1),
    });
    expect(await judgeMove(score, gameAt("startpos"), e2e4, 1_000_000, [60])).toEqual({
      move: e2e4,
      first: { moveScore: cp(5), bestScore: cp(60), loss: 55, nodes: 1_000_000 },
      final: { moveScore: cp(-1), bestScore: cp(70), loss: 71, nodes: 4_000_000 },
    });
  });

  test("keeps a loss clear of every line", async () => {
    const score = scoresBy({ "best 1000000": cp(60), "e2e4 1000000": cp(30) });
    const judged = await judgeMove(score, gameAt("startpos"), e2e4, 1_000_000, [15, 60]);
    expect(judged.final).toBe(judged.first);
    expect(judged.final).toMatchObject({ loss: 30, nodes: 1_000_000 });
  });
});

describe("text", () => {
  test.each([
    [12.4, "12"],
    [-3, "-3"],
    [Infinity, "mate"],
  ])("writes a loss of %f as %s", (loss, text) => {
    expect(lossText(loss)).toBe(text);
  });

  test("writes a score as its kind and value", () => {
    expect([scoreText(cp(-20)), scoreText(mate(-1))]).toEqual(["cp -20", "mate -1"]);
  });
});
