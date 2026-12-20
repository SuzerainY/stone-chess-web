export type Pair = { readonly candidate: number; readonly reference: number };

export type ScaleFit = { readonly slope: number; readonly r: number; readonly low: number; readonly high: number };

export const intervalZ = 1.96;

export function mean(values: readonly number[]): number | undefined {
  return values.length === 0 ? undefined : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function spread(values: readonly number[], centre: number): number {
  return Math.sqrt(values.reduce((sum, value) => sum + (value - centre) ** 2, 0) / values.length);
}

function covariance(pairs: readonly Pair[], candidateMean: number, referenceMean: number): number {
  const products = pairs.map((pair) => (pair.candidate - candidateMean) * (pair.reference - referenceMean));
  return products.reduce((sum, value) => sum + value, 0) / pairs.length;
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(-1, value));
}

export function reducedMajorAxis(pairs: readonly Pair[]): ScaleFit | undefined {
  const candidates = pairs.map((pair) => pair.candidate);
  const references = pairs.map((pair) => pair.reference);
  const candidateMean = mean(candidates);
  const referenceMean = mean(references);
  if (candidateMean === undefined || referenceMean === undefined) {
    return undefined;
  }
  const candidateSd = spread(candidates, candidateMean);
  const referenceSd = spread(references, referenceMean);
  if (candidateSd === 0 || referenceSd === 0) {
    return undefined;
  }
  const slope = referenceSd / candidateSd;
  const r = clampUnit(covariance(pairs, candidateMean, referenceMean) / (candidateSd * referenceSd));
  const half = intervalZ * Math.sqrt((1 - r * r) / pairs.length);
  return { slope, r, low: slope * Math.exp(-half), high: slope * Math.exp(half) };
}

export function meanOffset(pairs: readonly Pair[]): number | undefined {
  return mean(pairs.map((pair) => pair.candidate - pair.reference));
}
