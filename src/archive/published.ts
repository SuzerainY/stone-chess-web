import { papers } from "@/content/archive";

import type { Paper } from "./paper";
import { shownPaper, shownPapers } from "./registry";

export function visiblePapers(): readonly Paper[] {
  return shownPapers(papers, process.env);
}

export function visiblePaper(slug: string): Paper | undefined {
  return shownPaper(papers, process.env, slug);
}
