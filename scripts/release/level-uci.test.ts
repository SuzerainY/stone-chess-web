import { INITIAL_FEN } from "chessops/fen";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { legalMoves } from "@/game/moves";
import type { HorizonStrength } from "@/play/horizon";
import { belowFullLevels, horizonStrengths, levelStrengths, type BelowFullLevelId, type Strength } from "@/play/levels";

import {
  createLevelEngine,
  levelEngineArgs,
  parseShares,
  levelSeed,
  parsePosition,
  serve,
  stoneSearch,
  type LevelEngine,
} from "./level-uci";
import type { SearchLines, UciEngine } from "./stone-process";

type FakeStone = UciEngine & { readonly searches: string[]; readonly newGames: () => number };

const onlyMoveFen = "7k/8/8/8/8/8/6q1/K7 w - - 0 1";

function lineScore(position: string, go: string): number {
  let sum = 0;
  for (const char of `${position} ${go}`) {
    sum = (sum * 31 + char.charCodeAt(0)) % 9973;
  }
  return (sum % 400) - 200;
}

function fakeStone(answer?: (position: string, go: string) => SearchLines): FakeStone {
  const searches: string[] = [];
  let newGames = 0;
  const scored = (position: string, go: string): SearchLines => ({
    info: [`info depth 1 score cp ${lineScore(position, go)} nodes 20 pv e2e4`],
    bestmove: "bestmove e2e4",
  });
  return {
    name: "Stone test",
    searches,
    newGames: () => newGames,
    setOption: () => Promise.resolve(),
    newGame: () => {
      newGames++;
      return Promise.resolve();
    },
    search: (position, go) => {
      searches.push(`${position} | ${go}`);
      return Promise.resolve((answer ?? scored)(position, go));
    },
    close: () => Promise.resolve(),
  };
}

function wired(level: BelowFullLevelId, stone: UciEngine = fakeStone(), strength: Strength = levelStrengths[level]) {
  const written: string[] = [];
  const engine = createLevelEngine(level, strength, stone, (line) => written.push(line));
  return { engine, written };
}

async function* streamOf(lines: readonly string[]): AsyncIterable<string> {
  for (const line of lines) {
    yield line;
  }
}

async function bestMove(engine: LevelEngine, written: string[], position: string): Promise<string> {
  written.length = 0;
  await engine.handle(position);
  await engine.handle("go wtime 60000 btime 60000 winc 600 binc 600");
  expect(written).toHaveLength(1);
  return written[0]?.replace(/^bestmove /, "") ?? "";
}

async function selfPlay(plies: number): Promise<readonly string[]> {
  const sides = [wired("beginner"), wired("casual")];
  const moves: string[] = [];
  for (let ply = 0; ply < plies; ply++) {
    const side = sides[ply % 2];
    if (side === undefined) {
      throw new Error("no side");
    }
    moves.push(await bestMove(side.engine, side.written, ["position startpos moves", ...moves].join(" ")));
  }
  return moves;
}

describe("levelEngineArgs", () => {
  test.each(belowFullLevels)("accepts the %s level with a Stone binary, at its own strength", (level) => {
    expect(levelEngineArgs(["--level", level, "--stone", "stone.exe"])).toEqual({
      level,
      strength: levelStrengths[level],
      stone: "stone.exe",
    });
  });

  test.each(["strongClub", "club"] as const)("plays %s at the node limit --nodes gives", (level) => {
    expect(levelEngineArgs(["--level", level, "--nodes", "1000", "--stone", "stone.exe"])).toEqual({
      level,
      strength: { kind: "nodeLimit", nodes: 1000 },
      stone: "stone.exe",
    });
  });

  test("replaces only the level's shares with --shares", () => {
    expect(levelEngineArgs(["--level", "casual", "--shares", "1:0.25,3:0.75", "--stone", "stone.exe"])).toEqual({
      level: "casual",
      strength: {
        ...horizonStrengths.casual,
        shares: [
          { horizon: 1, share: 0.25 },
          { horizon: 3, share: 0.75 },
        ],
      },
      stone: "stone.exe",
    });
  });

  test.each([
    ["Full strength", ["--level", "full", "--stone", "stone.exe"]],
    ["shares for a node-limit level", ["--level", "strongClub", "--shares", "1:1", "--stone", "stone.exe"]],
    ["both shares and nodes", ["--level", "club", "--shares", "1:1", "--nodes", "400", "--stone", "stone.exe"]],
    ["zero nodes", ["--level", "strongClub", "--nodes", "0", "--stone", "stone.exe"]],
    ["nodes that do not parse", ["--level", "strongClub", "--nodes", "1e3", "--stone", "stone.exe"]],
    ["an unknown level", ["--level", "grandmaster", "--stone", "stone.exe"]],
    ["no level", ["--stone", "stone.exe"]],
    ["no Stone binary", ["--level", "beginner"]],
    ["an empty Stone path", ["--level", "beginner", "--stone", ""]],
    ["a stray argument", ["--level", "beginner", "--stone", "stone.exe", "extra"]],
    ["shares that do not parse", ["--level", "beginner", "--shares", "h0=1", "--stone", "stone.exe"]],
    ["--shares with no value", ["--level", "beginner", "--stone", "stone.exe", "--shares"]],
  ])("refuses %s", (_name, args) => {
    expect(levelEngineArgs(args)).toBeUndefined();
  });
});

describe("parseShares", () => {
  test.each([
    ["1", [{ horizon: 1, share: 1 }]],
    [
      "0:0.15,1:0.5,2:0.35",
      [
        { horizon: 0, share: 0.15 },
        { horizon: 1, share: 0.5 },
        { horizon: 2, share: 0.35 },
      ],
    ],
    [
      "3:0.65,1:0.35",
      [
        { horizon: 3, share: 0.65 },
        { horizon: 1, share: 0.35 },
      ],
    ],
  ] as const)("reads %s", (text, shares) => {
    expect(parseShares(text === "1" ? "1:1" : text)).toEqual(shares);
  });

  test.each([
    ["an empty list", ""],
    ["shares that sum to less than 1", "1:0.3,3:0.6"],
    ["shares that sum to more than 1", "1:0.5,3:0.6"],
    ["a horizon given twice", "1:0.5,1:0.5"],
    ["a zero share", "1:0,3:1"],
    ["a negative horizon", "-1:0.5,1:0.5"],
    ["a fractional horizon", "1.5:1"],
    ["a share with no horizon", "0.5,1:0.5"],
    ["a trailing comma", "1:1,"],
    ["an exponent", "1:1e0"],
  ])("refuses %s", (_name, text) => {
    expect(parseShares(text)).toBeUndefined();
  });
});

describe("the level's UCI commands", () => {
  test("uci names the level and ends with uciok", async () => {
    const { engine, written } = wired("casual");
    await engine.handle("uci");
    expect(written).toEqual(["id name Stone casual", "uciok"]);
  });

  test("isready answers readyok", async () => {
    const { engine, written } = wired("beginner");
    await engine.handle("isready");
    expect(written).toEqual(["readyok"]);
  });

  test("ucinewgame starts a new game in Stone", async () => {
    const stone = fakeStone();
    const { engine, written } = wired("beginner", stone);
    await engine.handle("ucinewgame");
    expect(stone.newGames()).toBe(1);
    expect(written).toEqual([]);
  });

  test.each(["setoption name Hash value 16", "stop", "debug on", "", "   "])("ignores %j", async (line) => {
    const stone = fakeStone();
    const { engine, written } = wired("beginner", stone);
    await expect(engine.handle(line)).resolves.toBeUndefined();
    expect(written).toEqual([]);
    expect(stone.searches).toEqual([]);
  });

  test("go answers one legal bestmove after searching from the opponent's side", async () => {
    const stone = fakeStone();
    const { engine, written } = wired("casual", stone);
    const move = await bestMove(engine, written, "position startpos moves e2e4");
    const legal = legalMoves(parsePosition(["startpos", "moves", "e2e4"]).line.current).map(makeUci);
    expect(legal).toContain(move);
    expect(stone.searches.length).toBeGreaterThanOrEqual(legal.length);
    const opponentSearch = /^position fen (\S+ ){6}moves e2e4 \S+ \| go depth \d+$/;
    expect(stone.searches.filter((search) => !opponentSearch.test(search))).toEqual([]);
  });

  test("go searches at the strength it was given, not the level's own", async () => {
    const stone = fakeStone();
    const onlyH3: HorizonStrength = { ...horizonStrengths.beginner, shares: [{ horizon: 3, share: 1 }] };
    const { engine, written } = wired("beginner", stone, onlyH3);
    await bestMove(engine, written, "position startpos moves e2e4");
    expect(new Set(stone.searches.map((search) => search.split(" | ")[1]))).toEqual(new Set(["go depth 3"]));
  });

  test("go searches a node-limit level once at its limit, ignoring the clock", async () => {
    const stone = fakeStone();
    const { engine, written } = wired("strongClub", stone);
    expect(await bestMove(engine, written, "position startpos")).toBe("e2e4");
    expect(stone.searches).toEqual([`position fen ${INITIAL_FEN} moves | go movetime 3000 nodes 820`]);
  });

  test("go plays an only move without a search", async () => {
    const stone = fakeStone();
    const { engine, written } = wired("beginner", stone);
    expect(await bestMove(engine, written, `position fen ${onlyMoveFen}`)).toBe("a1b1");
    expect(stone.searches).toEqual([]);
  });

  test("go starts from the initial position when no position was given", async () => {
    const { engine, written } = wired("beginner");
    await engine.handle("go movetime 1000");
    const legal = legalMoves(parsePosition(["startpos"]).line.current).map(makeUci);
    expect(legal).toContain(written[0]?.replace(/^bestmove /, ""));
  });

  test("go fails when Stone's search answers no move", async () => {
    const stone = fakeStone(() => ({ info: [], bestmove: "bestmove (none)" }));
    const { engine } = wired("beginner", stone);
    await expect(engine.handle("go")).rejects.toThrow("beginner: Stone's search failed");
  });

  test.each([
    ["an illegal move", "position startpos moves e2e5"],
    ["a broken FEN", "position fen 8/8/8 w - - 0 1"],
    ["no start", "position moves e2e4"],
    ["a finished game", "position startpos moves f2f3 e7e5 g2g4 d8h4"],
  ])("position refuses %s", async (_name, line) => {
    const { engine } = wired("casual");
    await expect(async () => engine.handle(line)).rejects.toThrow(/^position /);
  });
});

describe("levelSeed", () => {
  test("is the same for the same game", () => {
    const tokens = ["startpos", "moves", "e2e4", "e7e5"];
    expect(levelSeed(parsePosition(tokens))).toBe(levelSeed(parsePosition(tokens)));
  });

  test("changes with a move", () => {
    const seeds = new Set(
      [["startpos"], ["startpos", "moves", "e2e4"], ["startpos", "moves", "d2d4"]].map((tokens) =>
        levelSeed(parsePosition(tokens)),
      ),
    );
    expect(seeds.size).toBe(3);
  });

  test("tells a FEN start from the same position reached by moves", () => {
    const byMoves = parsePosition(["startpos", "moves", "g1f3", "g8f6", "f3g1", "f6g8"]);
    const byFen = parsePosition(["startpos"]);
    expect(levelSeed(byMoves)).not.toBe(levelSeed(byFen));
  });
});

describe("stoneSearch", () => {
  test.each([
    ["white", "info depth 3 score cp 35 pv e2e4", { kind: "cp", cp: 35 }],
    ["black", "info depth 3 score cp 35 pv e7e5", { kind: "cp", cp: -35 }],
    ["black", "info depth 1 score mate 1 pv d8h4", { kind: "mate", moves: -1 }],
  ] as const)("reads the last score from %s's side as White's view", async (rootTurn, info, score) => {
    const lines = { info: ["info depth 1 score cp 1", info], bestmove: "bestmove e2e4" };
    const search = stoneSearch(fakeStone(() => lines));
    await expect(search({ position: "position startpos", go: "go depth 1", rootTurn })).resolves.toEqual({
      kind: "move",
      move: { from: 12, to: 28 },
      score,
    });
  });

  test("fails on a bestmove with no move", async () => {
    const search = stoneSearch(fakeStone(() => ({ info: [], bestmove: "bestmove (none)" })));
    await expect(search({ position: "position startpos", go: "go depth 1", rootTurn: "white" })).resolves.toEqual({
      kind: "failed",
    });
  });
});

describe("serve", () => {
  test("handles lines in order and stops at quit", async () => {
    const stone = fakeStone();
    const { engine, written } = wired("beginner", stone);
    await serve(engine, streamOf(["uci", "isready", "quit", "isready", "go"]));
    expect(written).toEqual(["id name Stone beginner", "uciok", "readyok"]);
    expect(stone.searches).toEqual([]);
  });

  test("returns when the input ends", async () => {
    const { engine, written } = wired("casual");
    await serve(engine, streamOf(["isready"]));
    expect(written).toEqual(["readyok"]);
  });
});

describe("a game between the two levels", () => {
  test("is the same game when played again", async () => {
    const first = await selfPlay(12);
    expect(first).toHaveLength(12);
    expect(await selfPlay(12)).toEqual(first);
  });
});
