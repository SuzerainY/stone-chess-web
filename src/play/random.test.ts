import { describe, expect, test } from "vitest";

import { randomSeed, seededRandom } from "./random";

function draws(seed: number, count: number): number[] {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => random());
}

describe("seededRandom", () => {
  test("replays the same sequence from the same seed", () => {
    expect(draws(20261218, 50)).toEqual(draws(20261218, 50));
  });

  test("gives a different sequence from a different seed", () => {
    expect(draws(1, 10)).not.toEqual(draws(2, 10));
  });

  test("draws from [0, 1), spread across the range", () => {
    const values = draws(7, 10_000);
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean).toBeCloseTo(0.5, 1);
  });
});

describe("randomSeed", () => {
  test.each([
    [0, 0],
    [0.5, 2_147_483_648],
    [0.9999999999, 4_294_967_295],
  ])("turns a draw of %f into the unsigned 32-bit seed %i", (draw, seed) => {
    expect(randomSeed(() => draw)).toBe(seed);
  });
});
