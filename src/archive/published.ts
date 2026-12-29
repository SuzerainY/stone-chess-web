import { papers } from "@/content/archive";

import type { Paper } from "./paper";
import { newestFirst, paperWithSlug } from "./registry";

export function archivePapers(): readonly Paper[] {
  return newestFirst(papers);
}

export function archivePaper(slug: string): Paper | undefined {
  return paperWithSlug(papers, slug);
}
