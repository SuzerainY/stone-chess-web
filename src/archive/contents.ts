import { appendixLetter } from "./labels";
import { pageIds, type Paper } from "./paper";

export type ContentsEntry = { readonly id: string; readonly label: string };

export type ContentsLabels = {
  readonly abstract: string;
  readonly contributions: string;
  readonly references: string;
  readonly appendix: (letter: string) => string;
  readonly versions: string;
  readonly cite: string;
};

export function contents(paper: Paper, labels: ContentsLabels): readonly ContentsEntry[] {
  return [
    { id: pageIds.abstract, label: labels.abstract },
    ...paper.sections.flatMap((section, index) => [
      { id: section.id, label: `${index + 1}. ${section.title}` },
      ...(section.subsections ?? []).map((sub, at) => ({ id: sub.id, label: `${index + 1}.${at + 1} ${sub.title}` })),
    ]),
    ...(paper.contributions === undefined ? [] : [{ id: pageIds.contributions, label: labels.contributions }]),
    ...(paper.references.length === 0 ? [] : [{ id: pageIds.references, label: labels.references }]),
    ...paper.appendices.map((section, index) => ({
      id: section.id,
      label: `${labels.appendix(appendixLetter(index))} ${section.title}`,
    })),
    { id: pageIds.versions, label: labels.versions },
    { id: pageIds.cite, label: labels.cite },
  ];
}

export type HeadingPosition = { readonly id: string; readonly top: number };

export type Viewport = {
  readonly line: number;
  readonly atEnd: boolean;
  readonly target: string;
};

export function currentHeading(headings: readonly HeadingPosition[], { line, atEnd, target }: Viewport): string | undefined {
  const passed = headings.findLast((heading) => heading.top <= line)?.id;
  const targeted = headings.find((heading) => heading.id === target && heading.top > line)?.id;
  return atEnd ? (targeted ?? headings.at(-1)?.id) : (passed ?? headings[0]?.id);
}
