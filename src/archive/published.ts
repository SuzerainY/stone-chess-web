import { papers } from "@/content/archive";

import type { Paper } from "./paper";
import { newestFirst, paperWithSlug } from "./registry";
import { supersession, works, type Supersession, type Work } from "./works";

export function archivePapers(): readonly Paper[] {
  return newestFirst(papers);
}

export function archivePaper(slug: string): Paper | undefined {
  return paperWithSlug(papers, slug);
}

export function archiveWorks(): readonly Work[] {
  return works(papers);
}

export function archiveSupersession(paper: Paper): Supersession | undefined {
  return supersession(papers, paper);
}
