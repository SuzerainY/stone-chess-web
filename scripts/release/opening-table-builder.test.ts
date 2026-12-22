import { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";
import { legalMoves } from "@/game/moves";
import { repetitionKey } from "@/game/rules";
import { mateCp } from "@/play/horizon";
import { tableJson, type TableSource } from "@/play/opening-table";

import {
  auditFile,
  buildNode,
  formatAudit,
  pathText,
  proposalCount,
  rankRootMoves,
  tableGames,
  tableOf,
  tableWindows,
  type BuiltNode,
  type Proposal,
} from "./opening-table-builder";
import { parseGameTokens, type SetGame } from "./positions";
import type { StockfishScores } from "./stockfish-loss";
import type { UciEngine } from "./stone-process";

const nodes = { stone: 1_000_000, stockfish: 1_000_000 };

const source: TableSource = {
  stone: { tag: "v0.4.0", benchNodes: 2_964_556, nodes: 1_000_000, proposals: 5 },
  stockfish: { name: "Stockfish 17.1", nodes: 1_000_000 },
};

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

type Calls = string[];

function scriptedStone(moverCp: Readonly<Record<string, number>>, calls: Calls = []): UciEngine {
  return {
    name: "Stone 0.4.0",
    setOption: () => Promise.resolve(),
    newGame: () => {
      calls.push("ucinewgame");
      return Promise.resolve();
    },
    search: (position, go) => {
      const move = position.split(" ").at(-1) ?? "";
      calls.push(`${move} ${go}`);
      const cpForChild = 0 - (moverCp[move] ?? -100);
      return Promise.resolve({
        info: [`info depth 9 score cp ${cpForChild + 50} lowerbound`, `info depth 9 score cp ${cpForChild}`],
        bestmove: "bestmove a7a6",
      });
    },
    close: () => Promise.resolve(),
  };
}

function lossesBy(losses: Readonly<Record<string, number | Score>>): StockfishScores {
  return (_game, searchmove, nodeCount) => {
    if (searchmove === undefined) {
      return Promise.resolve(cp(0));
    }
    const loss = losses[`${searchmove} ${nodeCount}`] ?? losses[searchmove] ?? 100;
    return Promise.resolve(typeof loss === "number" ? cp(0 - loss) : loss);
  };
}

function uciOf(moves: readonly { readonly move: NormalMove }[]): string[] {
  return moves.map((entry) => makeUci(entry.move));
}

describe("tableGames", () => {
  test("is the start position and the position after each of White's 20 first moves", () => {
    const games = tableGames();
    expect(games).toHaveLength(21);
    expect(games[0]?.moves).toEqual([]);
    expect(games.slice(1).map((game) => makeUci(game.moves[0] ?? { from: 0, to: 0 }))).toEqual(
      legalMoves(Chess.default()).map(makeUci),
    );
    expect(new Set(games.map((game) => repetitionKey(game.line.current))).size).toBe(21);
  });

  test("names the start position and each path for people", () => {
    expect([pathText([]), pathText(gameAt("startpos moves e2e4 c7c5").moves)]).toEqual(["startpos", "e2e4 c7c5"]);
  });
});

describe("rankRootMoves", () => {
  test("ranks every legal move by Stone's exact score from the mover's view, ties in move order", async () => {
    const stone = scriptedStone({ g1f3: 30, e2e4: 25, d2d4: 25 });
    const ranked = await rankRootMoves(stone, gameAt("startpos"), 1_000_000);
    const tied = legalMoves(Chess.default()).map(makeUci).filter((move) => move === "e2e4" || move === "d2d4");
    expect(uciOf(ranked).slice(0, 3)).toEqual(["g1f3", ...tied]);
    expect(ranked.map((move) => move.cp).slice(0, 4)).toEqual([30, 25, 25, -100]);
    expect(ranked).toHaveLength(20);
  });

  test("searches each root move from a new game at the given nodes", async () => {
    const calls: Calls = [];
    await rankRootMoves(scriptedStone({}, calls), gameAt("startpos moves e2e4"), 1_000_000);
    expect(calls).toHaveLength(40);
    expect(calls.slice(0, 2)).toEqual(["ucinewgame", expect.stringMatching(/ go nodes 1000000$/)]);
    expect(calls.filter((call) => call === "ucinewgame")).toHaveLength(20);
  });

  test("scores a mating move without a search", async () => {
    const calls: Calls = [];
    const ranked = await rankRootMoves(scriptedStone({}, calls), gameAt("startpos moves f2f3 e7e5 g2g4"), 1_000_000);
    expect(ranked[0]).toEqual({ move: expect.anything(), cp: mateCp });
    expect(makeUci(ranked[0]?.move ?? { from: 0, to: 0 })).toBe("d8h4");
    expect(calls.some((call) => call.startsWith("d8h4"))).toBe(false);
  });

  test("refuses a search with no exact score", async () => {
    const bounded: UciEngine = {
      ...scriptedStone({}),
      search: () => Promise.resolve({ info: ["info depth 9 score cp 5 upperbound"], bestmove: "bestmove e7e5" }),
    };
    await expect(rankRootMoves(bounded, gameAt("startpos"), 1_000_000)).rejects.toThrow(/no exact score/);
  });
});

describe("buildNode", () => {
  const stoneTop = { g1f3: 40, e2e4: 35, d2d4: 30, c2c4: 25, b1c3: 20, f2f4: 15 };

  test("proposes Stone's top five and has Stockfish judge each, near a table window at 4x nodes", async () => {
    const losses = { g1f3: 3, e2e4: 22, "e2e4 4000000": 12, d2d4: 35, "d2d4 4000000": 41, c2c4: cp(-99), b1c3: 60 };
    const built = await buildNode(scriptedStone(stoneTop), lossesBy(losses), gameAt("startpos"), nodes);
    const ranks = built.proposals.map((proposal) => [makeUci(proposal.judged.move), proposal.rank, proposal.stoneCp]);
    expect(ranks).toEqual([
      ["g1f3", 1, 40],
      ["e2e4", 2, 35],
      ["d2d4", 3, 30],
      ["c2c4", 4, 25],
      ["b1c3", 5, 20],
    ]);
    expect(built.proposals.map((proposal) => [proposal.judged.final.loss, proposal.judged.final.nodes])).toEqual([
      [3, 1_000_000],
      [12, 4_000_000],
      [41, 4_000_000],
      [99, 1_000_000],
      [60, 1_000_000],
    ]);
    expect(proposalCount).toBe(5);
    expect(tableWindows).toEqual([40, 15]);
  });

  test("proposes every legal move when there are fewer than five", async () => {
    const built = await buildNode(scriptedStone({}), lossesBy({}), gameAt("fen k7/8/8/8/8/p7/P7/K7 w - - 0 1"), nodes);
    expect(uciOf(built.proposals.map((proposal) => proposal.judged))).toEqual(["a1b1"]);
  });
});

function proposal(move: NormalMove, rank: number, loss: number, nodeCount = 1_000_000): Proposal {
  const moveScore = Number.isFinite(loss) ? cp(0 - loss) : mate(-1);
  const judged = { moveScore, bestScore: cp(0), loss, nodes: nodeCount };
  return { rank, stoneCp: 30 - rank, judged: { move, first: judged, final: judged } };
}

describe("tableOf", () => {
  test("keeps the proposals within the widest window, a mate against the mover never", () => {
    const game = gameAt("startpos");
    const [a, b, c, d] = legalMoves(game.line.current);
    if (a === undefined || b === undefined || c === undefined || d === undefined) {
      throw new Error("the start position has 20 moves");
    }
    const built: BuiltNode = {
      game,
      proposals: [proposal(a, 1, -2), proposal(b, 2, 40), proposal(c, 3, 40.5), proposal(d, 4, Infinity)],
    };
    const table = tableOf([built], source);
    expect(uciOf(table.positions.get(repetitionKey(game.line.current))?.moves ?? [])).toEqual([a, b].map(makeUci));
  });

  test("keeps a node where every proposal was vetoed, so the clubs' majority counts it", () => {
    const game = gameAt("startpos moves e2e4");
    const [only] = legalMoves(game.line.current);
    const table = tableOf([{ game, proposals: only === undefined ? [] : [proposal(only, 1, 90)] }], source);
    expect(table.positions.get(repetitionKey(game.line.current))).toEqual({ path: game.moves, moves: [] });
    expect(tableJson(table)).toContain('"moves": []');
  });
});

describe("formatAudit", () => {
  test("writes every proposal with its first and final loss and the levels that keep it", () => {
    const game = gameAt("startpos moves e2e4");
    const [a, b, c] = legalMoves(game.line.current);
    if (a === undefined || b === undefined || c === undefined) {
      throw new Error("1.e4 has 20 replies");
    }
    const rescored: Proposal = {
      ...proposal(b, 2, 30, 4_000_000),
      judged: { ...proposal(b, 2, 30, 4_000_000).judged, first: proposal(b, 2, 33).judged.first },
    };
    const text = formatAudit([{ game, proposals: [proposal(a, 1, 10), rescored, proposal(c, 3, Infinity)] }]);
    expect(text.split("\n")).toEqual([
      "path\trank\tmove\tstone cp\tfirst loss\tfirst nodes\tloss\tnodes\tstockfish move\tstockfish best\tkept by",
      `e2e4\t1\t${makeUci(a)}\t29\t10\t1000000\t10\t1000000\tcp -10\tcp 0\tbeginner casual club strongClub full`,
      `e2e4\t2\t${makeUci(b)}\t28\t33\t1000000\t30\t4000000\tcp -30\tcp 0\tbeginner casual club strongClub`,
      `e2e4\t3\t${makeUci(c)}\t27\tmate\t1000000\tmate\t1000000\tmate -1\tcp 0\tvetoed`,
      "",
    ]);
  });
});

describe("auditFile", () => {
  test("puts a build's audit record beside the release data, named for the proposing release", () => {
    expect(auditFile({ tag: "v0.4.0", benchNodes: 2_964_556 }).replaceAll("\\", "/")).toMatch(
      /\/scripts\/release\/data\/opening-table-v0\.4\.0\.tsv$/,
    );
  });
});
