import { lastUpdated, type Paper } from "./paper";

export function newestFirst(papers: readonly Paper[]): readonly Paper[] {
  return papers.toSorted((a, b) => lastUpdated(b).localeCompare(lastUpdated(a)) || a.slug.localeCompare(b.slug));
}

export function paperWithSlug(papers: readonly Paper[], slug: string): Paper | undefined {
  return papers.find((paper) => paper.slug === slug);
}
