import { describe, expect, test } from "vitest";

import { animatesMove } from "./board-animation";

describe("animatesMove", () => {
  test("animates a single move", () => {
    expect(animatesMove(40, 41, false)).toBe(true);
  });

  test.each([
    ["the plies held back by the delay, arriving together at the end", 40, 43],
    ["two moves at once", 40, 42],
    ["the same position again", 40, 40],
    ["a position from before the one shown", 40, 39],
  ])("jumps without animation for %s", (_, shownPly, nextPly) => {
    expect(animatesMove(shownPly, nextPly, false)).toBe(false);
  });

  test("jumps without animation to the first position it shows", () => {
    expect(animatesMove(undefined, 1, false)).toBe(false);
  });

  test("never animates under reduced motion", () => {
    expect(animatesMove(40, 41, true)).toBe(false);
  });
});
