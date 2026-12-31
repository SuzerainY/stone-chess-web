import type { EvidenceRef, PaperText } from "./paper";
import type { PairCount, TypeCounts } from "./type-counts";
import { listedType, type TypeList } from "./type-list";

export type LinkedPair = { readonly a: string; readonly b: string; readonly reason: string };

export type PairRow = { readonly pair: PairCount; readonly link: string | undefined };

export type PairsBlock = {
  readonly kind: "type-pairs";
  readonly caption: PaperText;
  readonly rows: readonly PairRow[];
  readonly more: number;
  readonly source: EvidenceRef;
};

export const pairRules = { floor: [1, 200], overlap: [1, 2], rows: 20 } as const;

export const pairKey = (a: string, b: string) => [a, b].toSorted().join(" | ");

export const rarer = (pair: PairCount) => Math.min(pair.withA, pair.withB);

export const lift = (pair: PairCount) => (pair.withBoth * pair.total) / (pair.withA * pair.withB);

function common(count: number, total: number): boolean {
  const [top, bottom] = pairRules.floor;
  return count * bottom >= total * top;
}

export function eligible(pair: PairCount, contextNames: ReadonlySet<string>): boolean {
  const [top, bottom] = pairRules.overlap;
  return (
    !contextNames.has(pair.a) &&
    !contextNames.has(pair.b) &&
    common(pair.withA, pair.total) &&
    common(pair.withB, pair.total) &&
    pair.withBoth * bottom >= rarer(pair) * top
  );
}

const higher = (a: PairCount, b: PairCount) => b.withBoth * rarer(a) - a.withBoth * rarer(b);

export function rankedPairs(counts: TypeCounts, contextNames: ReadonlySet<string>): readonly PairCount[] {
  return counts.pairs.filter((pair) => eligible(pair, contextNames)).toSorted(higher);
}

export function pairRows(counts: TypeCounts, contextNames: ReadonlySet<string>, links: readonly LinkedPair[]) {
  const reasons = new Map(links.map((link) => [pairKey(link.a, link.b), link.reason]));
  const ranked = rankedPairs(counts, contextNames);
  const rows = ranked.slice(0, pairRules.rows).map((pair) => ({ pair, link: reasons.get(pairKey(pair.a, pair.b)) }));
  return { rows, more: ranked.length - rows.length };
}

export const linkedRows = (rows: readonly PairRow[]) => rows.filter((row) => row.link !== undefined).length;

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
