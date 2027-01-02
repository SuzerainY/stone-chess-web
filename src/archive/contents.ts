import { appendixLetter } from "./labels";
import { pageIds, type Paper, type Section } from "./paper";

export type ContentsEntry = { readonly id: string; readonly label: string; readonly depth: number };

export type ContentsLabels = {
  readonly abstract: string;
  readonly contributions: string;
  readonly references: string;
  readonly appendix: (letter: string) => string;
  readonly revisions: string;
  readonly cite: string;
};

const pagePart = (id: string, label: string): ContentsEntry => ({ id, label, depth: 0 });

function subsectionEntries(section: Section, number: string, depth: number): readonly ContentsEntry[] {
  return (section.subsections ?? []).flatMap((sub, at) => {
    const subNumber = `${number}.${at + 1}`;
    return [{ id: sub.id, label: `${subNumber} ${sub.title}`, depth }, ...subsectionEntries(sub, subNumber, depth + 1)];
  });
}

export function contents(paper: Paper, labels: ContentsLabels): readonly ContentsEntry[] {
  return [
    pagePart(pageIds.abstract, labels.abstract),
    ...paper.sections.flatMap((section, index) => [
      pagePart(section.id, `${index + 1}. ${section.title}`),
      ...subsectionEntries(section, `${index + 1}`, 1),
    ]),
    ...(paper.contributions === undefined ? [] : [pagePart(pageIds.contributions, labels.contributions)]),
    ...(paper.references.length === 0 ? [] : [pagePart(pageIds.references, labels.references)]),
    ...paper.appendices.map((section, index) =>
      pagePart(section.id, `${labels.appendix(appendixLetter(index))} ${section.title}`),
    ),
    pagePart(pageIds.revisions, labels.revisions),
    pagePart(pageIds.cite, labels.cite),
  ];
}

export type HeadingPosition = { readonly id: string; readonly top: number; readonly clearance: number };

export type Viewport = {
  readonly atEnd: boolean;
  readonly target: string;
};

const readingSlackPx = 16;

const isReached = ({ top, clearance }: HeadingPosition) => top <= clearance + readingSlackPx;

export function currentHeading(headings: readonly HeadingPosition[], { atEnd, target }: Viewport): string | undefined {
  const passed = headings.findLast(isReached)?.id;
  const targeted = headings.find((heading) => heading.id === target && !isReached(heading))?.id;
  return atEnd ? (targeted ?? headings.at(-1)?.id) : (passed ?? headings[0]?.id);
}
