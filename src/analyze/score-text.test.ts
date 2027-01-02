import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";

import { barText, countText, scoreText, sideAhead, whiteShare } from "./score-text";

const cp = (value: number): Score => ({ kind: "cp", cp: value });
const mate = (moves: number): Score => ({ kind: "mate", moves });

describe("a score", () => {
  test.each([
    [cp(130), "+1.3", "+1.3"],
    [cp(-40), "-0.4", "-0.4"],
    [cp(0), "0.0", "0.0"],
    [cp(4), "0.0", "0.0"],
    [cp(-4), "0.0", "0.0"],
    [cp(5), "+0.1", "+0.1"],
    [cp(-5), "-0.1", "-0.1"],
    [cp(994), "+9.9", "+9.9"],
    [cp(996), "+10.0", "+10"],
    [cp(-1260), "-12.6", "-13"],
    [mate(5), "#5", "#5"],
    [mate(-12), "#-12", "#-12"],
  ])("is written from White's side, and in at most four characters in the bar: %j", (score, text, bar) => {
    expect(scoreText(score)).toBe(text);
    expect(barText(score)).toBe(bar);
    expect(bar.length).toBeLessThanOrEqual(4);
  });

  test.each([
    [cp(0), 50],
    [cp(100), 60],
    [cp(400), 75],
    [cp(-400), 25],
    [mate(1), 100],
    [mate(-9), 0],
  ])("fills White's share of the bar: %j", (score, share) => {
    expect(whiteShare(score)).toBeCloseTo(share, 10);
  });

  test("is printed on the side that is ahead, and on White's when level", () => {
    expect([cp(30), cp(-30), cp(-4), mate(3), mate(-3)].map(sideAhead)).toEqual([
      "white",
      "black",
      "white",
      "white",
      "black",
    ]);
  });
});

describe("a node count", () => {
  test.each([
    [26, "26"],
    [999, "999"],
    [1_000, "1.0k"],
    [9_949, "9.9k"],
    [9_950, "10k"],
    [676_364, "676k"],
    [999_499, "999k"],
    [999_500, "1.0M"],
    [2_134_000, "2.1M"],
    [43_600_000, "44M"],
    [1_240_000_000, "1.2B"],
  ])("is short: %d", (count, text) => {
    expect(countText(count)).toBe(text);
  });
});
