import { lastUpdated, type Paper } from "./paper";

export function latestUpdateFirst(a: Paper, b: Paper): number {
  return lastUpdated(b).localeCompare(lastUpdated(a)) || a.slug.localeCompare(b.slug);
}

export function newestFirst(papers: readonly Paper[]): readonly Paper[] {
  return papers.toSorted(latestUpdateFirst);
}

export function paperWithSlug(papers: readonly Paper[], slug: string): Paper | undefined {
  return papers.find((paper) => paper.slug === slug);
}

export function sharedSlugs(papers: readonly Paper[]): readonly string[] {
  const slugs = papers.map((paper) => paper.slug);
  return [...new Set(slugs.filter((slug, index) => slugs.indexOf(slug) !== index))];
}
