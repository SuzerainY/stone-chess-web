import { Chess } from "chessops/chess";
import { makeUci, parseUci } from "chessops/util";
import type { NormalMove } from "chessops/types";
import { describe, expect, test } from "vitest";

import { repetitionKey } from "@/game/rules";

import {
  nodeKey,
  parseOpeningTable,
  tableJson,
  tableMoves,
  tableWindowCp,
  widestWindowCp,
  type OpeningTable,
  type TableMove,
} from "./opening-table";

function uci(text: string): NormalMove {
  const move = parseUci(text);
  if (move === undefined || !("from" in move)) {
    throw new Error(`test move ${text}`);
  }
  return move;
}

function stored(text: string, loss: number): TableMove {
  return { move: uci(text), loss, stoneCp: 20 - loss, nodes: 1_000_000 };
}

const source = {
  stone: { tag: "v0.4.0", benchNodes: 2_964_556, nodes: 1_000_000, proposals: 5 },
  stockfish: { name: "Stockfish 17.1", nodes: 1_000_000 },
};

const e4 = [uci("e2e4")];

const table: OpeningTable = {
  source,
  positions: new Map([
    [nodeKey([]), { path: [], moves: [stored("e2e4", 3), stored("d2d4", 15), stored("b1c3", 40)] }],
    [nodeKey(e4), { path: e4, moves: [stored("e7e5", 0), stored("c7c5", -4)] }],
  ]),
};

type Json = Record<string, unknown>;

function tableObject(): Json {
  return JSON.parse(tableJson(table)) as Json;
}

function positionsOf(object: Json): Json {
  return object.positions as Json;
}

function startNode(object: Json): Json {
  return positionsOf(object)[nodeKey([])] as Json;
}

function firstMove(object: Json): Json {
  return (startNode(object).moves as Json[])[0] as Json;
}

describe("the table windows", () => {
  test("keep 15 cp for Full strength and 40 cp for every other level, the widest 40", () => {
    expect(tableWindowCp).toEqual({ beginner: 40, casual: 40, club: 40, strongClub: 40, full: 15 });
    expect(widestWindowCp).toBe(40);
  });

  test.each([
    ["full", ["e2e4", "d2d4"]],
    ["beginner", ["e2e4", "d2d4", "b1c3"]],
    ["casual", ["e2e4", "d2d4", "b1c3"]],
    ["club", ["e2e4", "d2d4", "b1c3"]],
    ["strongClub", ["e2e4", "d2d4", "b1c3"]],
  ] as const)("give %s the moves within its window, the window included", (level, moves) => {
    const start = table.positions.get(nodeKey([]));
    expect(start === undefined ? [] : tableMoves(start, level).map((move) => makeUci(move.move))).toEqual(moves);
  });
});

describe("nodeKey", () => {
  test("keys a node by the repetition key of the position its path reaches from the start", () => {
    const position = Chess.default();
    position.play(uci("e2e4"));
    expect(nodeKey(e4)).toBe(repetitionKey(position));
    expect(nodeKey([])).toBe(repetitionKey(Chess.default()));
  });
});

describe("tableJson and parseOpeningTable", () => {
  test("read back the table they write", () => {
    expect(parseOpeningTable(JSON.parse(tableJson(table)))).toEqual({ kind: "ok", table });
  });

  test("write each node under its key, with its path and moves in Stone's spelling", () => {
    expect(positionsOf(tableObject())[nodeKey(e4)]).toEqual({
      path: ["e2e4"],
      moves: [
        { move: "e7e5", loss: 0, stoneCp: 20, nodes: 1_000_000 },
        { move: "c7c5", loss: -4, stoneCp: 24, nodes: 1_000_000 },
      ],
    });
  });

  test("keep a node with no moves", () => {
    const empty: OpeningTable = { source, positions: new Map([[nodeKey([]), { path: [], moves: [] }]]) };
    expect(parseOpeningTable(JSON.parse(tableJson(empty)))).toEqual({ kind: "ok", table: empty });
  });
});

describe("parseOpeningTable refuses", () => {
  const start = nodeKey([]);

  function edited(change: (object: Json) => void): () => unknown {
    return () => {
      const object = tableObject();
      change(object);
      return object;
    };
  }

  const foolsMate = ["f2f3", "e7e5", "g2g4", "d8h4"];

  test.each([
    ["a table that is not an object", () => [], undefined, "shape"],
    ["a Stone source with no tag", edited((object) => delete (object.stone as Json).tag), undefined, "shape"],
    ["Stockfish nodes of 0", edited((object) => ((object.stockfish as Json).nodes = 0)), undefined, "shape"],
    ["a path that is not a list", edited((object) => (startNode(object).path = "startpos")), start, "shape"],
    ["moves that are not a list", edited((object) => (startNode(object).moves = {})), start, "shape"],
    ["an illegal path", edited((object) => (startNode(object).path = ["e2e5"])), start, "path"],
    ["a path that ends the game", edited((object) => (startNode(object).path = foolsMate)), start, "path"],
    ["a path to another position", edited((object) => (startNode(object).path = ["d2d4"])), start, "key"],
    ["an illegal move", edited((object) => (firstMove(object).move = "e7e5")), start, "move"],
    ["a move not in Stone's spelling", edited((object) => (firstMove(object).move = "E2E4")), start, "move"],
    ["a move listed twice", edited((object) => (firstMove(object).move = "d2d4")), start, "duplicate"],
    ["a loss over the widest window", edited((object) => (firstMove(object).loss = 40.5)), start, "loss"],
    ["a move with no loss", edited((object) => delete firstMove(object).loss), start, "shape"],
    ["a move with fractional nodes", edited((object) => (firstMove(object).nodes = 1.5)), start, "shape"],
  ] as const)("%s", (_name, value, key, problem) => {
    expect(parseOpeningTable(value())).toEqual({ kind: "error", key, problem });
  });
});

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

const junk: readonly unknown[] = [null, 0, -1, 1.5, "", "e2e4", [], {}, ["e2e4"], Infinity, true];

function mutate(value: unknown, random: () => number): unknown {
  if (typeof value !== "object" || value === null || random() < 0.2) {
    return junk[Math.floor(random() * junk.length)];
  }
  const copy: Json | unknown[] = Array.isArray(value) ? [...value] : { ...(value as Json) };
  const keys = Object.keys(copy);
  const key = keys[Math.floor(random() * keys.length)];
  if (key !== undefined) {
    (copy as Json)[key] = mutate((copy as Json)[key], random);
  }
  return copy;
}

describe("parseOpeningTable on damaged tables", () => {
  test("answers every one with a table or a problem, never by throwing", () => {
    const random = seeded(2026);
    const original = tableObject();
    for (let round = 0; round < 2000; round += 1) {
      const parsed = parseOpeningTable(mutate(original, random));
      expect(["ok", "error"]).toContain(parsed.kind);
    }
  });
});
