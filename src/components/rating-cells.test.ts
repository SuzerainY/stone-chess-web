import { describe, expect, test } from "vitest";

import { lichessContent } from "@/content/lichess";
import type { Profile } from "@/lichess/profile";

import { ratingCells } from "./rating-cells";

const cells = (perfs: Profile["perfs"]) => ratingCells({ perfs }, lichessContent.stats);

describe("ratingCells", () => {
  test("shows each settled rating as its number, blitz before rapid", () => {
    expect(
      cells({
        rapid: { rating: 2085, provisional: false },
        blitz: { rating: 1883, provisional: false },
      }),
    ).toEqual([
      { label: "Blitz", value: "1883" },
      { label: "Rapid", value: "2085" },
    ]);
  });

  test("shows a provisional rating as the word Provisional", () => {
    expect(cells({ rapid: { rating: 2373, provisional: true } })).toEqual([
      { label: "Rapid", value: "Provisional" },
    ]);
  });

  test("shows only the speeds the profile has", () => {
    expect(cells({ rapid: { rating: 2373, provisional: true } }).map((cell) => cell.label)).toEqual(["Rapid"]);
  });

  test("shows no cells when the profile has neither speed", () => {
    expect(cells({})).toEqual([]);
  });
});
