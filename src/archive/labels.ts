import type { PaperHref } from "@/content/site";

import { allSections, type Paper } from "./paper";

export type Labels = ReadonlyMap<string, string>;

const blockNames = { figure: "Figure", table: "Table" } as const;

const firstLetter = "A".charCodeAt(0);

export const appendixLetter = (index: number) => String.fromCharCode(firstLetter + index);

function sectionLabels(paper: Paper): [string, string][] {
  return [
    ...paper.sections.flatMap((section, index): [string, string][] => [
      [section.id, `Section ${index + 1}`],
      ...(section.subsections ?? []).map((sub, at): [string, string] => [sub.id, `Section ${index + 1}.${at + 1}`]),
    ]),
    ...paper.appendices.map((section, index): [string, string] => [section.id, `Appendix ${appendixLetter(index)}`]),
  ];
}

export function labels(paper: Paper): Labels {
  const counts = { figure: 0, table: 0 };
  const entries = sectionLabels(paper);
  for (const block of allSections(paper).flatMap((section) => section.blocks)) {
    if (block.kind === "figure" || block.kind === "table") {
      counts[block.kind] += 1;
      entries.push([block.id, `${blockNames[block.kind]} ${counts[block.kind]}`]);
    }
  }
  return new Map(entries);
}

export function referenceNumbers(paper: Paper): ReadonlyMap<string, number> {
  return new Map(paper.references.map((reference, index) => [reference.id, index + 1]));
}

export type TextContext = {
  readonly labels: Labels;
  readonly citations: ReadonlyMap<string, number>;
  readonly page: PaperHref | "";
};

export function textContext(paper: Paper, page: TextContext["page"]): TextContext {
  return { labels: labels(paper), citations: referenceNumbers(paper), page };
}
