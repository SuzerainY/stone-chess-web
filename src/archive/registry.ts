import { lastUpdated, type Paper } from "./paper";

export const draftsSwitch = "ARCHIVE_DRAFTS";

export type Environment = Readonly<Record<string, string | undefined>>;

export function showsDrafts(env: Environment): boolean {
  return env[draftsSwitch] === "1";
}

export function shownPapers(papers: readonly Paper[], env: Environment): readonly Paper[] {
  const drafts = showsDrafts(env);
  return papers
    .filter((paper) => drafts || paper.status !== "draft")
    .toSorted((a, b) => lastUpdated(b).localeCompare(lastUpdated(a)) || a.slug.localeCompare(b.slug));
}

export function shownPaper(papers: readonly Paper[], env: Environment, slug: string): Paper | undefined {
  return shownPapers(papers, env).find((paper) => paper.slug === slug);
}
