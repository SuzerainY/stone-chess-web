import { describe, expect, test } from "vitest";

import { mean, meanOffset, reducedMajorAxis, type Pair } from "./scale-statistics";

function pairs(candidates: readonly number[], reference: (candidate: number) => number): readonly Pair[] {
  return candidates.map((candidate) => ({ candidate, reference: reference(candidate) }));
}

const spreadOut = [-120, -45, -10, 0, 15, 60, 95, 140];

describe("reducedMajorAxis", () => {
  test("gives k for a pure scale k, with full agreement and no width", () => {
    const fit = reducedMajorAxis(pairs(spreadOut, (candidate) => 1.3 * candidate));
    expect(fit?.slope).toBeCloseTo(1.3, 12);
    expect(fit?.r).toBeCloseTo(1, 12);
    expect(fit?.low).toBeCloseTo(1.3, 6);
    expect(fit?.high).toBeCloseTo(1.3, 6);
  });

  test("ignores a constant offset", () => {
    const scaled = reducedMajorAxis(pairs(spreadOut, (candidate) => 0.8 * candidate));
    const offset = reducedMajorAxis(pairs(spreadOut, (candidate) => 0.8 * candidate + 45));
    expect(offset?.slope).toBeCloseTo(scaled?.slope ?? 0, 12);
    expect(offset?.r).toBeCloseTo(1, 12);
  });

  test("treats both builds alike: swapping them inverts the slope", () => {
    const forward = pairs([1, 2, 3, 4], (candidate) => [2, 1, 4, 3][candidate - 1] ?? 0);
    const swapped = forward.map((pair) => ({ candidate: pair.reference, reference: pair.candidate }));
    expect(reducedMajorAxis(swapped)?.slope).toBeCloseTo(1 / (reducedMajorAxis(forward)?.slope ?? 1), 12);
  });

  test("gives r and a 95% interval of exp(ln(slope) ± 1.96·√((1 − r²)/n))", () => {
    const fit = reducedMajorAxis(pairs([1, 2, 3, 4], (candidate) => [2, 1, 4, 3][candidate - 1] ?? 0));
    expect(fit?.slope).toBeCloseTo(1, 12);
    expect(fit?.r).toBeCloseTo(0.6, 12);
    expect(fit?.low).toBeCloseTo(Math.exp(-0.784), 12);
    expect(fit?.high).toBeCloseTo(Math.exp(0.784), 12);
  });

  test("keeps the slope's size when the builds disagree in sign, which r shows", () => {
    const fit = reducedMajorAxis(pairs(spreadOut, (candidate) => -2 * candidate));
    expect(fit?.slope).toBeCloseTo(2, 12);
    expect(fit?.r).toBeCloseTo(-1, 12);
  });

  test.each([
    [[]],
    [[{ candidate: 10, reference: 20 }]],
    [pairs([5, 5, 5], (candidate) => candidate * 2)],
    [pairs([1, 2, 3], () => 40)],
  ])("has no fit when a build has no spread: %o", (given) => {
    expect(reducedMajorAxis(given)).toBeUndefined();
  });
});

describe("mean and meanOffset", () => {
  test("averages, with no value for nothing", () => {
    expect(mean([1, 2, 6])).toBe(3);
    expect(mean([])).toBeUndefined();
  });

  test("gives the new build's average lead over the reference", () => {
    expect(meanOffset(pairs([10, 20, 30], (candidate) => candidate - 4))).toBe(4);
    expect(meanOffset([])).toBeUndefined();
  });
});
