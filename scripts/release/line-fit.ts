export type Sample = { readonly x: number; readonly delta: number; readonly low: number; readonly high: number };

export type FittedLine = {
  readonly centre: number;
  readonly deltaAtCentre: number;
  readonly weight: number;
  readonly spread: number;
  readonly slope: number;
};

export type Prediction = { readonly delta: number; readonly error: number };

export type CrossingPoint = { readonly at: number; readonly margin: number };

export const confidenceZ = 1.959964;

export function standardError(sample: Pick<Sample, "low" | "high">): number {
  return (sample.high - sample.low) / (2 * confidenceZ);
}

function weightedSum(samples: readonly Sample[], term: (sample: Sample) => number): number {
  return samples.reduce((sum, sample) => sum + term(sample) / standardError(sample) ** 2, 0);
}

export function hasTwoXs(samples: readonly Sample[]): boolean {
  return new Set(samples.map((sample) => sample.x)).size >= 2;
}

export function fitSamples(samples: readonly Sample[]): FittedLine {
  const weight = weightedSum(samples, () => 1);
  const centre = weightedSum(samples, (sample) => sample.x) / weight;
  const deltaAtCentre = weightedSum(samples, (sample) => sample.delta) / weight;
  const spread = weightedSum(samples, (sample) => (sample.x - centre) ** 2);
  const covariance = weightedSum(samples, (sample) => (sample.x - centre) * (sample.delta - deltaAtCentre));
  return { centre, deltaAtCentre, weight, spread, slope: covariance / spread };
}

export function slopeInterval(line: FittedLine): readonly [number, number] {
  const margin = confidenceZ / Math.sqrt(line.spread);
  return [line.slope - margin, line.slope + margin];
}

export function predictedAt(line: FittedLine, x: number): Prediction {
  const offset = x - line.centre;
  return {
    delta: line.deltaAtCentre + line.slope * offset,
    error: Math.sqrt(1 / line.weight + offset ** 2 / line.spread),
  };
}

export function crossingPoint(line: FittedLine, target: number): CrossingPoint {
  const at = line.centre + (target - line.deltaAtCentre) / line.slope;
  return { at, margin: (confidenceZ * predictedAt(line, at).error) / Math.abs(line.slope) };
}
