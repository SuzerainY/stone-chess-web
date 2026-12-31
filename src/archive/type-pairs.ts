import type { EvidenceRef, PaperText } from "./paper";
import type { PairCount, TypeCounts } from "./type-counts";
import { listedType, type TypeList } from "./type-list";

export type LinkedPair = { readonly a: string; readonly b: string; readonly reason: string };

export type PairsBlock = {
  readonly kind: "type-pairs";
  readonly considered: number;
  readonly reaching: readonly PairCount[];
  readonly more: number;
  readonly source: EvidenceRef;
  readonly note?: PaperText;
};

export const pairRules = { floor: [1, 200], overlap: [1, 2], rows: 20 } as const;

export const pairKey = (a: string, b: string) => [a, b].toSorted().join(" | ");

export const rarer = (pair: PairCount) => Math.min(pair.withA, pair.withB);

export const lift = (pair: PairCount) => (pair.withBoth * pair.total) / (pair.withA * pair.withB);

export function rarerType(pair: PairCount): readonly [rarer: string, other: string] {
  return pair.withB < pair.withA ? [pair.b, pair.a] : [pair.a, pair.b];
}

function common(count: number, total: number): boolean {
  const [top, bottom] = pairRules.floor;
  return count * bottom >= total * top;
}

export function considered(pair: PairCount, contextNames: ReadonlySet<string>): boolean {
  return (
    !contextNames.has(pair.a) &&
    !contextNames.has(pair.b) &&
    common(pair.withA, pair.total) &&
    common(pair.withB, pair.total)
  );
}

export function reaches(pair: PairCount): boolean {
  const [top, bottom] = pairRules.overlap;
  return pair.withBoth * bottom >= rarer(pair) * top;
}

export const eligible = (pair: PairCount, contextNames: ReadonlySet<string>) =>
  considered(pair, contextNames) && reaches(pair);

const higher = (a: PairCount, b: PairCount) => b.withBoth * rarer(a) - a.withBoth * rarer(b);

export function rankedPairs(counts: TypeCounts, contextNames: ReadonlySet<string>): readonly PairCount[] {
  return counts.pairs.filter((pair) => eligible(pair, contextNames)).toSorted(higher);
}

export function pairsBlock(counts: TypeCounts, contextNames: ReadonlySet<string>, source: EvidenceRef): PairsBlock {
  const ranked = rankedPairs(counts, contextNames);
  const reaching = ranked.slice(0, pairRules.rows);
  return {
    kind: "type-pairs",
    considered: counts.pairs.filter((pair) => considered(pair, contextNames)).length,
    reaching,
    more: ranked.length - reaching.length,
    source,
  };
}

export function linkedReaching(counts: TypeCounts, links: readonly LinkedPair[]): readonly PairCount[] {
  const keys = new Set(links.map((link) => pairKey(link.a, link.b)));
  return counts.pairs.filter((pair) => keys.has(pairKey(pair.a, pair.b)) && reaches(pair));
}

export function linkProblems(list: TypeList, links: readonly LinkedPair[]): readonly string[] {
  const keys = links.map((link) => pairKey(link.a, link.b));
  return [
    ...links
      .flatMap((link) => [link.a, link.b])
      .filter((name) => listedType(list, name) === undefined)
      .map((name) => `the linked pairs name ${name}, which the list does not hold`),
    ...keys.filter((key, at) => keys.indexOf(key) !== at).map((key) => `the pair ${key} is linked twice`),
    ...links.filter((link) => link.a === link.b).map((link) => `${link.a} is linked to itself`),
  ];
}
