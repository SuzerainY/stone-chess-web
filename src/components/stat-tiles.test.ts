import { describe, expect, test } from "vitest";

import { lichessContent } from "@/content/lichess";
import type { Profile } from "@/lichess/profile";

import { statTiles } from "./stat-tiles";

function profile(perfs: Profile["perfs"], gamesPlayed = 25): Profile {
  return { perfs, gamesPlayed };
}

const gamesTile = { label: "Games on Lichess", value: "25", detail: undefined };

describe("statTiles", () => {
  test("shows a provisional rating as the word Provisional, with its rated games", () => {
    const tiles = statTiles(profile({ rapid: { rating: 2373, games: 2, provisional: true } }), lichessContent.stats);
    expect(tiles).toEqual([{ label: "Lichess rapid", value: "Provisional", detail: "2 rated games" }, gamesTile]);
  });

  test("shows a settled rating as its number", () => {
    const tiles = statTiles(profile({ rapid: { rating: 2105, games: 31, provisional: false } }), lichessContent.stats);
    expect(tiles[0]).toEqual({ label: "Lichess rapid", value: "2105", detail: "31 rated games" });
  });

  test("says 1 rated game in the singular", () => {
    const tiles = statTiles(profile({ blitz: { rating: 2000, games: 1, provisional: true } }), lichessContent.stats);
    expect(tiles[0]?.detail).toBe("1 rated game");
  });

  test("groups the thousands in the rated games, as in the games tile", () => {
    const tiles = statTiles(
      profile({ blitz: { rating: 1644, games: 220_050, provisional: false } }, 1_444_470),
      lichessContent.stats,
    );
    expect(tiles).toEqual([
      { label: "Lichess blitz", value: "1644", detail: "220,050 rated games" },
      { label: "Games on Lichess", value: "1,444,470", detail: undefined },
    ]);
  });

  test("shows blitz before rapid", () => {
    const tiles = statTiles(
      profile({
        rapid: { rating: 2100, games: 40, provisional: false },
        blitz: { rating: 2050, games: 60, provisional: false },
      }),
      lichessContent.stats,
    );
    expect(tiles.map((tile) => tile.label)).toEqual(["Lichess blitz", "Lichess rapid", "Games on Lichess"]);
  });

  test("hides a perf with no games, such as Lichess's placeholder 3000", () => {
    const tiles = statTiles(
      profile({
        blitz: { rating: 3000, games: 0, provisional: true },
        rapid: { rating: 2373, games: 2, provisional: true },
      }),
      lichessContent.stats,
    );
    expect(tiles.map((tile) => tile.label)).toEqual(["Lichess rapid", "Games on Lichess"]);
  });

  test("shows one no-rating tile when neither perf has games", () => {
    const tiles = statTiles(profile({ blitz: { rating: 3000, games: 0, provisional: true } }), lichessContent.stats);
    expect(tiles).toEqual([
      { label: "Lichess rating", value: "no rated games yet", detail: undefined },
      gamesTile,
    ]);
  });

  test("groups the thousands of the game count", () => {
    expect(statTiles(profile({}, 13707), lichessContent.stats).at(-1)?.value).toBe("13,707");
  });
});
