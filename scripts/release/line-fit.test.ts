import { describe, expect, test } from "vitest";

import {
  confidenceZ,
  crossingPoint,
  fitSamples,
  hasTwoXs,
  predictedAt,
  slopeInterval,
  standardError,
} from "./line-fit";

function sample(x: number, delta: number, error = 10) {
  return { x, delta, low: delta - confidenceZ * error, high: delta + confidenceZ * error };
}

const onLine = [sample(1, 30), sample(2, 10), sample(3, -10)];

describe("the weighted line fit", () => {
  test("reads a sample's standard error from its 95% interval", () => {
    expect(standardError(sample(1, 0, 12))).toBeCloseTo(12, 9);
  });

  test("needs samples at two x values or more", () => {
    expect(hasTwoXs([sample(1, 0), sample(1, 5)])).toBe(false);
    expect(hasTwoXs(onLine)).toBe(true);
  });

  test("recovers the line the samples lie on", () => {
    const line = fitSamples(onLine);
    expect(line.slope).toBeCloseTo(-20, 9);
    expect(line.centre).toBeCloseTo(2, 9);
    expect(predictedAt(line, 2.5).delta).toBeCloseTo(0, 9);
  });

  test("weighs each sample by the inverse square of its error", () => {
    const line = fitSamples([sample(1, 0, 1), sample(2, 0, 1), sample(3, 30, 100)]);
    expect(Math.abs(line.slope)).toBeLessThan(0.1);
  });

  test("gives the slope a 95% interval from the samples' errors", () => {
    const [low, high] = slopeInterval(fitSamples(onLine));
    expect(high - low).toBeCloseTo(2 * confidenceZ * Math.sqrt(1 / (2 / 100)), 9);
  });

  test("crosses any target, with a margin from the prediction's error over the slope's size", () => {
    const line = fitSamples(onLine);
    const { at, margin } = crossingPoint(line, -10);
    expect(at).toBeCloseTo(3, 9);
    expect(margin).toBeCloseTo((confidenceZ * predictedAt(line, 3).error) / 20, 9);
  });
});
