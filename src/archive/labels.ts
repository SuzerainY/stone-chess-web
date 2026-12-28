import type { Paper } from "./paper";

export type Labels = ReadonlyMap<string, string>;

const blockNames = { figure: "Figure", table: "Table" } as const;

export function labels(paper: Paper): Labels {
  const counts = { figure: 0, table: 0 };
  const entries: [string, string][] = paper.sections.map((section, index) => [section.id, `Section ${index + 1}`]);
  for (const block of paper.sections.flatMap((section) => section.blocks)) {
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
