import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import {
  advertisedOptions,
  engineName,
  finalScore,
  optionProblem,
  siteScore,
  startUci,
  type UciEngine,
} from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));

function fake(script: object = {}, timeoutMs?: number): Promise<UciEngine> {
  return startUci(process.execPath, [fakeEngine, JSON.stringify(script)], timeoutMs);
}

const stoneOptions = advertisedOptions([
  "id name Stone 0.3.0",
  "option name Hash type spin default 16 min 1 max 32768",
  "option name Move Overhead type spin default 100 min 0 max 5000",
  "option name Ponder type check default false",
  "uciok",
]);

describe("advertisedOptions and optionProblem", () => {
  test.each([
    "setoption name Hash value 64",
    "setoption name hash value 1",
    "setoption name Move Overhead value 5000",
  ])("accepts %s", (command) => {
    expect(optionProblem(command, stoneOptions)).toBeUndefined();
  });

  test.each([
    ["an option the engine does not offer", "setoption name Threads value 1"],
    ["a value below the minimum", "setoption name Hash value 0"],
    ["a value above the maximum", "setoption name Move Overhead value 5001"],
    ["a value that is not an integer", "setoption name Hash value 6.5"],
    ["an option that is not a spin", "setoption name Ponder value true"],
    ["a command that is not setoption", "setoption name Hash"],
  ])("refuses %s", (_case, command) => {
    expect(optionProblem(command, stoneOptions)).toBeDefined();
  });

  test("reads the engine's name from its id line", () => {
    expect(engineName(["id author someone", "id name Stone 0.3.0", "uciok"])).toBe("Stone 0.3.0");
    expect(engineName(["uciok"])).toBeUndefined();
  });
});

describe("startUci", () => {
  test("completes the handshake, sets an offered option and returns a search's info lines and bestmove", async () => {
    const engine = await fake();
    expect(engine.name).toBe("Fake 1.0");
    await engine.setOption("setoption name Hash value 64");
    await engine.newGame();
    const result = await engine.search("position startpos moves", "go nodes 1000");
    expect(result.info).toHaveLength(3);
    expect(result.info.at(-1)).toMatch(/^info depth 3 score cp 17 /);
    expect(result.bestmove).toBe("bestmove e2e4");
    await engine.close();
  });

  test("refuses an option the engine does not offer, sending nothing, and stays usable", async () => {
    const engine = await fake();
    await expect(engine.setOption("setoption name Threads value 1")).rejects.toThrow(/does not offer/);
    await expect(engine.newGame()).resolves.toBeUndefined();
    await engine.close();
  });

  test("refuses an engine that gives no name", async () => {
    await expect(fake({ name: null })).rejects.toThrow(/no "id name"/);
  });

  test("reports an engine that exits, with its stderr, and refuses every later call", async () => {
    const engine = await fake({ exitOn: "go" });
    await expect(engine.search("position startpos moves", "go nodes 400")).rejects.toThrow(/code 3.*crashed on go/);
    await expect(engine.newGame()).rejects.toThrow(/code 3/);
  });

  test("gives up on an engine that does not answer in time", async () => {
    const engine = await fake({ silentOn: "isready" }, 300);
    await expect(engine.newGame()).rejects.toThrow(/no answer to "isready" in 300 ms/);
  });

  test("gives the handshake the full answer time, so a slow start is not timed out", async () => {
    const engine = await fake({ uciDelayMs: 600 }, 300);
    await expect(engine.newGame()).resolves.toBeUndefined();
    await engine.close();
  });

  test("treats a line nobody asked for as a broken protocol", async () => {
    const engine = await fake({ chatter: true });
    await expect(engine.newGame()).rejects.toThrow(/unexpected line "info string unasked"/);
  });

  test("refuses a program that cannot be started", async () => {
    await expect(startUci("./no-such-engine", [])).rejects.toThrow(/no-such-engine/);
  });
});

describe("finalScore", () => {
  test.each([
    [["info depth 9 score cp 31 nodes 5", "info depth 10 score cp -12 nodes 9"], { kind: "cp", cp: -12 }],
    [["info depth 20 score mate 3 nodes 5"], { kind: "mate", moves: 3 }],
    [["info depth 9 score cp 31 nodes 5", "info depth 10 score cp 80 lowerbound nodes 9"], { kind: "cp", cp: 31 }],
    [["info depth 9 score cp 31 nodes 5", "info depth 10 score cp -5 upperbound nodes 9", "info string x"], { kind: "cp", cp: 31 }],
    [["info string nothing"], undefined],
  ])("keeps the side to move's last exact score in %o", (info, score) => {
    expect(finalScore(info)).toEqual(score);
  });
});

describe("siteScore", () => {
  test("keeps the last scored info line from White's view, as the site's engine does", () => {
    const info = ["info depth 9 score cp 31 nodes 5", "info depth 10 score cp -12 nodes 9", "info string x"];
    expect(siteScore(info, "white")).toEqual({ kind: "cp", cp: -12 });
    expect(siteScore(info, "black")).toEqual({ kind: "cp", cp: 12 });
    expect(siteScore(["info depth 3 score mate 2 nodes 9"], "black")).toEqual({ kind: "mate", moves: -2 });
    expect(siteScore(["info string nothing"], "white")).toBeUndefined();
  });
});
