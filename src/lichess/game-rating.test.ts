import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { ratingAfterGame, ratingsFromGames } from "./game-rating";
import type { JsonObject } from "./json";
import { lacksAPerf } from "./profile";

const botId = "stonechessgo";
const recorded = (name: string): string => readFileSync(new URL(`./testdata/${name}`, import.meta.url), "utf8");

function recordedGames(): JsonObject[] {
  return recorded("last-games.ndjson")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as JsonObject);
}

type Players = Record<"white" | "black", Record<string, unknown>>;

function withNewest(change: (game: Record<string, unknown>, bot: Record<string, unknown>) => void): JsonObject[] {
  const games = recordedGames();
  const newest = structuredClone(games[0]) as Record<string, unknown>;
  const players = newest["players"] as Players;
  const bot = [players.white, players.black].find((player) => (player["user"] as { id: string }).id === botId);
  change(newest, bot ?? {});
  return [newest as JsonObject, ...games.slice(1)];
}

describe("ratingsFromGames", () => {
  test("reads each speed's rating after the bot's newest rated game, from its rating and ratingDiff", () => {
    expect(ratingsFromGames(recordedGames(), botId)).toEqual({
      ok: true,
      profile: {
        perfs: {
          blitz: { rating: 2177 + 3, provisional: false },
          rapid: { rating: 2320 + 3, provisional: false },
        },
      },
    });
  });

  test("reads a rated finished game without a ratingDiff as no change, as Lichess leaves out a diff of 0", () => {
    const games = withNewest((_, bot) => {
      delete bot["ratingDiff"];
    });
    expect(ratingsFromGames(games, botId)).toMatchObject({ profile: { perfs: { blitz: { rating: 2177 } } } });
  });

  test("skips a casual game, whose rating says nothing about the bot's current one", () => {
    const games = withNewest((game) => {
      game["rated"] = false;
    });
    expect(ratingsFromGames(games, botId)).toMatchObject({ profile: { perfs: { blitz: { rating: 2172 + 5 } } } });
  });

  test("skips a game that ended without a result", () => {
    const games = withNewest((game) => {
      game["status"] = "noStart";
    });
    expect(ratingsFromGames(games, botId)).toMatchObject({ profile: { perfs: { blitz: { rating: 2172 + 5 } } } });
  });

  test("skips a game at a speed the card does not show", () => {
    const games = withNewest((game) => {
      game["speed"] = "bullet";
    });
    expect(ratingsFromGames(games, botId)).toMatchObject({ profile: { perfs: { blitz: { rating: 2172 + 5 } } } });
  });

  test("marks the rating provisional when Lichess marks the bot's rating in that game provisional", () => {
    const games = withNewest((_, bot) => {
      bot["provisional"] = true;
    });
    expect(ratingsFromGames(games, botId)).toMatchObject({
      profile: { perfs: { blitz: { rating: 2180, provisional: true } } },
    });
  });

  test("leaves out a speed with no rated game among the newest, so the browser reads the profile for it", () => {
    const blitzOnly = recordedGames().filter((game) => game["speed"] === "blitz");
    const result = ratingsFromGames(blitzOnly, botId);
    expect(result).toEqual({ ok: true, profile: { perfs: { blitz: { rating: 2180, provisional: false } } } });
    expect(lacksAPerf(result)).toBe(true);
    expect(lacksAPerf(ratingsFromGames(recordedGames(), botId))).toBe(false);
  });
});

describe("ratingAfterGame", () => {
  test("reads the bot's rating after a recorded finished game from Lichess's current-game export", () => {
    const game = JSON.parse(recorded("current-game-finished.json")) as JsonObject;
    expect(ratingAfterGame(game, botId)).toEqual({ perf: "blitz", rating: { rating: 1887 - 4, provisional: false } });
  });

  test("reads no rating from a game the bot did not play", () => {
    const game = JSON.parse(recorded("current-game-finished.json")) as JsonObject;
    expect(ratingAfterGame(game, "someoneelse")).toBeUndefined();
  });
});
