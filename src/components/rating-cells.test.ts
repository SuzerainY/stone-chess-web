import { describe, expect, test } from "vitest";

import { lichessContent } from "@/content/lichess";
import type { Profile } from "@/lichess/profile";

import { ratingCells } from "./rating-cells";

const cells = (perfs: Profile["perfs"]) => ratingCells({ perfs }, lichessContent.stats);

describe("ratingCells", () => {
  test("shows each settled rating as its number, blitz before rapid", () => {
    expect(
      cells({
        rapid: { rating: 2085, games: 42, provisional: false },
        blitz: { rating: 1883, games: 93, provisional: false },
      }),
    ).toEqual([
      { label: "Blitz", value: "1883" },
      { label: "Rapid", value: "2085" },
    ]);
  });

  test("shows a provisional rating as the word Provisional", () => {
    expect(cells({ rapid: { rating: 2373, games: 2, provisional: true } })).toEqual([
      { label: "Rapid", value: "Provisional" },
    ]);
  });

  test("hides a speed with no games, such as Lichess's placeholder 3000", () => {
    expect(
      cells({
        blitz: { rating: 3000, games: 0, provisional: true },
        rapid: { rating: 2373, games: 2, provisional: true },
      }).map((cell) => cell.label),
    ).toEqual(["Rapid"]);
  });

  test("shows no cells when neither speed has games", () => {
    expect(cells({ blitz: { rating: 3000, games: 0, provisional: true } })).toEqual([]);
  });
});
