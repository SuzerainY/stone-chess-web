import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { decodeLastGame } from "./last-game";

const botId = "stonechessgo";

const recorded = readFileSync(new URL("./testdata/last-games.ndjson", import.meta.url), "utf8");
const games = recorded
  .trim()
  .split("\n")
  .map((line): Record<string, unknown> => JSON.parse(line));

const exportOf = (lines: readonly Record<string, unknown>[]): string =>
  lines.map((line) => `${JSON.stringify(line)}\n`).join("");
function recordedGame(index: number): Record<string, unknown> {
  const game = games[index];
  if (game === undefined) {
    throw new Error(`the recording has no game ${index}`);
  }
  return game;
}

const newest = recordedGame(0);
const second = recordedGame(1);
const third = recordedGame(2);
const noStart = { ...newest, status: "noStart", winner: undefined };
const variant = { ...newest, variant: "chess960" };
const fromPosition = { ...newest, variant: "fromPosition" };

describe("decodeLastGame", () => {
  test("reads the newest game of a recorded export as the last game", () => {
    expect(decodeLastGame(recorded, botId)).toMatchObject({
      kind: "finished",
      game: { head: { id: "yCeAE9wC" }, status: "mate", winner: "white" },
    });
  });

  test("skips a game that never started and takes the next one", () => {
    expect(decodeLastGame(exportOf([noStart, second]), botId)).toMatchObject({ game: { head: { id: "jLXoeEyH" } } });
  });

  test.each([
    ["Chess960", variant],
    ["a game from a position", fromPosition],
  ])("skips %s and takes the next standard game", (_, game) => {
    expect(decodeLastGame(exportOf([game, second]), botId)).toMatchObject({ game: { head: { id: "jLXoeEyH" } } });
  });

  test("skips several unusable games in a row", () => {
    expect(decodeLastGame(exportOf([noStart, variant, fromPosition, third]), botId)).toMatchObject({
      game: { head: { id: "DLBwZq7M" }, status: "draw", winner: undefined },
    });
  });

  test("finds no last game when no game in the export can be shown", () => {
    expect(decodeLastGame(exportOf([noStart, variant, fromPosition]), botId)).toEqual({ kind: "skipped" });
  });

  test("finds no last game in an empty export", () => {
    expect(decodeLastGame("", botId)).toEqual({ kind: "skipped" });
  });

  test("treats an export with a malformed line as unreadable", () => {
    expect(decodeLastGame(`${recorded}{"id":`, botId)).toBeUndefined();
    expect(decodeLastGame(`${recorded}[]\n`, botId)).toBeUndefined();
  });
});
