import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { NormalMove } from "chessops/types";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";
import { legalMoves } from "@/game/moves";
import { parseJson } from "@/lichess/json";
import { nodeKey, parseOpeningTable, type OpeningTable, type TableMove, type TableNode } from "@/play/opening-table";

import { openingTableFile, tableGames } from "./opening-table-builder";
import {
  breadthFailures,
  coverageFailures,
  formatGateRows,
  fullBreadthPaths,
  gateFailures,
  gateRows,
  releaseGateCp,
  structuralFailures,
} from "./opening-table-validator";
import { parseGameTokens } from "./positions";
import { stockfishScores, type StockfishScores } from "./stockfish-loss";
import { startUci } from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));
const stockfishOptions = ["option name Threads type spin default 1 min 1 max 1024"];

const source = {
  stone: { tag: "v0.4.0", benchNodes: 2_964_556, nodes: 1_000_000, proposals: 5 },
  stockfish: { name: "Stockfish 17.1", nodes: 1_000_000 },
};

function cp(value: number): Score {
  return { kind: "cp", cp: value };
}

function pathOf(tokens: string): readonly NormalMove[] {
  const parsed = parseGameTokens(`startpos moves ${tokens}`.trim().split(" "));
  if (parsed.kind !== "ok") {
    throw new Error(`test path ${tokens}: ${parsed.problem}`);
  }
  return parsed.game.moves;
}

function node(path: readonly NormalMove[], losses: readonly number[]): TableNode {
  const game = parseGameTokens(["startpos", "moves", ...path.map(makeUci)]);
  const moves = game.kind === "ok" ? legalMoves(game.game.line.current) : [];
  const stored = losses.map((loss, index): TableMove | undefined => {
    const move = moves[index];
    return move === undefined ? undefined : { move, loss, stoneCp: 0, nodes: 1_000_000 };
  });
  return { path, moves: stored.filter((move) => move !== undefined) };
}

function tableWith(losses: (path: readonly NormalMove[], index: number) => readonly number[]): OpeningTable {
  const nodes = tableGames().map((game, index) => node(game.moves, losses(game.moves, index)));
  return { source, positions: new Map(nodes.map((entry) => [nodeKey(entry.path), entry])) };
}

const broad = tableWith(() => [0, 10]);

describe("the committed opening table", () => {
  test("parses, holds exactly the 21 nodes of its tree, and meets the breadth rules", () => {
    const parsed = parseOpeningTable(parseJson(readFileSync(openingTableFile, "utf8")));
    expect(parsed.kind).toBe("ok");
    const table = parsed.kind === "ok" ? parsed.table : { source, positions: new Map() };
    expect(table.positions.size).toBe(21);
    expect(structuralFailures(table)).toEqual([]);
  });
});

describe("coverageFailures", () => {
  test("passes a table that holds exactly the start position and the 20 first moves", () => {
    expect(coverageFailures(broad)).toEqual([]);
  });

  test("names a missing node and a node outside the tree", () => {
    const positions = new Map(broad.positions);
    positions.delete(nodeKey(pathOf("e2e4")));
    const extra = node(pathOf("e2e4 e7e5"), [0]);
    positions.set(nodeKey(extra.path), extra);
    expect(coverageFailures({ source, positions })).toEqual([
      "the table lacks e2e4",
      "the table holds e2e4 e7e5, outside its tree",
    ]);
  });
});

describe("breadthFailures", () => {
  test("checks Full strength at the start position and after 1.e4, 1.d4, 1.c4 and 1.Nf3", () => {
    expect(fullBreadthPaths.map((path) => path.map(makeUci).join(" "))).toEqual(["", "e2e4", "d2d4", "c2c4", "g1f3"]);
  });

  test("passes when every named node keeps two Full strength moves", () => {
    expect(breadthFailures(broad)).toEqual([]);
  });

  test("fails a named node with fewer than two moves within Full strength's window, but no other node", () => {
    const narrow = tableWith((path) => {
      const text = path.map(makeUci).join(" ");
      return text === "d2d4" ? [0, 16] : text === "b2b3" ? [0] : [0, 15];
    });
    expect(breadthFailures(narrow)).toEqual(["full keeps 1 moves at d2d4, fewer than 2"]);
  });

  function clubFailures(table: OpeningTable): readonly string[] {
    return breadthFailures(table).filter((failure) => !failure.startsWith("full"));
  }

  test("passes the clubs at 11 broad nodes of 21, a strict majority", () => {
    expect(clubFailures(tableWith((_path, index) => (index < 11 ? [0, 40] : [0, 41])))).toEqual([]);
  });

  test("fails both clubs at 10 broad nodes of 21", () => {
    expect(clubFailures(tableWith((_path, index) => (index < 10 ? [0, 40] : [0, 41])))).toEqual([
      "club keeps 2 or more moves at 10 of 21 nodes, not a majority",
      "strongClub keeps 2 or more moves at 10 of 21 nodes, not a majority",
    ]);
  });

  test("counts a node with no moves in the clubs' majority", () => {
    expect(clubFailures(tableWith((_path, index) => (index < 11 ? [0, 0] : [])))).toEqual([]);
    expect(structuralFailures(tableWith((_path, index) => (index < 10 ? [0, 0] : [])))).toContain(
      "club keeps 2 or more moves at 10 of 21 nodes, not a majority",
    );
  });
});

describe("the release gates", () => {
  test("are 25 cp for Full strength and 60 cp for every level with a 40 cp window", () => {
    expect(releaseGateCp).toEqual({ beginner: 60, casual: 60, club: 60, strongClub: 60, full: 25 });
  });

  test("fail 3...Nf6?? in the Scholar line, mated in one, at every level that keeps it", async () => {
    const scholar = pathOf("e2e4 e7e5 f1c4 b8c6 d1h5");
    const nf6 = { move: { from: 62, to: 45 }, loss: 0, stoneCp: 30, nodes: 1_000_000 };
    const table: OpeningTable = { source, positions: new Map([[nodeKey(scholar), { path: scholar, moves: [nf6] }]]) };
    const stockfish = await startUci(process.execPath, [
      fakeEngine,
      JSON.stringify({ options: stockfishOptions, scores: [["searchmoves g8f6", "mate -1"]] }),
    ]);
    const rows = await gateRows(stockfishScores(stockfish), table, 1_000_000);
    await stockfish.close();
    expect(gateFailures(rows)).toEqual([
      "beginner at e2e4 e7e5 f1c4 b8c6 d1h5 g8f6: loses to mate, over 60",
      "casual at e2e4 e7e5 f1c4 b8c6 d1h5 g8f6: loses to mate, over 60",
      "club at e2e4 e7e5 f1c4 b8c6 d1h5 g8f6: loses to mate, over 60",
      "strongClub at e2e4 e7e5 f1c4 b8c6 d1h5 g8f6: loses to mate, over 60",
      "full at e2e4 e7e5 f1c4 b8c6 d1h5 g8f6: loses to mate, over 25",
    ]);
  });

  test("check each move only at the levels whose window keeps it, rescoring near each level's gate", async () => {
    const start = node([], [10, 30]);
    const [kept, clubOnly] = start.moves.map((entry) => makeUci(entry.move));
    const losses: Readonly<Record<string, number>> = {
      [`${kept} 1000000`]: 20,
      [`${kept} 4000000`]: 26,
      [`${clubOnly} 1000000`]: 45,
    };
    const score: StockfishScores = (_game, searchmove, nodes) =>
      Promise.resolve(searchmove === undefined ? cp(0) : cp(0 - (losses[`${searchmove} ${nodes}`] ?? 0)));
    const table: OpeningTable = { source, positions: new Map([[nodeKey([]), start]]) };
    const rows = await gateRows(score, table, 1_000_000);
    expect(rows.map((row) => [row.level, makeUci(row.stored.move), row.judged.final.loss])).toEqual([
      ["beginner", kept, 20],
      ["beginner", clubOnly, 45],
      ["casual", kept, 20],
      ["casual", clubOnly, 45],
      ["club", kept, 20],
      ["club", clubOnly, 45],
      ["strongClub", kept, 20],
      ["strongClub", clubOnly, 45],
      ["full", kept, 26],
    ]);
    expect(gateFailures(rows)).toEqual([`full at startpos ${kept}: loses 26 cp, over 25`]);
    expect(formatGateRows(rows).split("\n").slice(0, 2)).toEqual([
      "path\tlevel\tmove\tstored loss\tfirst loss\tloss\tnodes\tstockfish move",
      `startpos\tbeginner\t${kept}\t10\t20\t20\t1000000\tcp -20`,
    ]);
    expect(formatGateRows(rows).split("\n").at(-1)).toBe(`startpos\tfull\t${kept}\t10\t20\t26\t4000000\tcp -26`);
  });
});
