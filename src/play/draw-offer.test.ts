import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";

import { acceptsDraw, drawCheckGo } from "./draw-offer";

const cp = (value: number): Score => ({ kind: "cp", cp: value });
const mate = (moves: number): Score => ({ kind: "mate", moves });

describe("acceptsDraw", () => {
  test.each([
    [cp(-30), "white", true],
    [cp(-29), "white", false],
    [cp(-250), "white", true],
    [cp(0), "white", false],
    [cp(40), "white", false],
    [mate(-3), "white", true],
    [mate(5), "white", false],
  ] as const)("as White, Stone answers a score of %o from White's view with %s", (score, color, accepts) => {
    expect(acceptsDraw(score, color)).toBe(accepts);
  });

  test.each([
    [cp(30), true],
    [cp(29), false],
    [cp(-200), false],
    [mate(4), true],
    [mate(-2), false],
  ] as const)("as Black, Stone reads White's %o from its own side, accepting: %s", (score, accepts) => {
    expect(acceptsDraw(score, "black")).toBe(accepts);
  });

  test("scores the offered position with a short node-limited search, the same on every clock", () => {
    expect(drawCheckGo).toMatch(/^go nodes \d+$/);
  });

  test("declines when the search gave no score", () => {
    expect(acceptsDraw(undefined, "white")).toBe(false);
  });
});
