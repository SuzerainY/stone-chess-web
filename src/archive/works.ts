import { editionSeries, type Edition, type EditionSeries, type Paper } from "./paper";
import { latestUpdateFirst } from "./registry";

export type StandalonePaper = Paper & { readonly edition?: undefined };

export type EditionPaper = Paper & { readonly edition: Edition };

export type Work =
  | { readonly current: StandalonePaper; readonly otherEditions: readonly [] }
  | { readonly current: EditionPaper; readonly otherEditions: readonly EditionPaper[] };

export type Supersession = { readonly shown: EditionPaper; readonly newest: EditionPaper };

const isStandalone = (paper: Paper): paper is StandalonePaper => paper.edition === undefined;

const isEdition = (paper: Paper): paper is EditionPaper => paper.edition !== undefined;

const versionParts = (paper: EditionPaper): readonly number[] => paper.edition.version.split(".").map(Number);

function highestVersionFirst(a: EditionPaper, b: EditionPaper): number {
  const [left, right] = [versionParts(a), versionParts(b)];
  return left.reduce((order, part, at) => order || (right[at] ?? 0) - part, 0);
}

function editionsOf(papers: readonly Paper[], series: EditionSeries): readonly EditionPaper[] {
  return papers
    .filter(isEdition)
    .filter((paper) => paper.edition.series === series)
    .toSorted(highestVersionFirst);
}

export function currentEdition(papers: readonly Paper[], series: EditionSeries): EditionPaper | undefined {
  const editions = editionsOf(papers, series);
  return editions.find((paper) => paper.status !== "draft") ?? editions[0];
}

function seriesWork(papers: readonly Paper[], series: EditionSeries): readonly Work[] {
  const current = currentEdition(papers, series);
  return current === undefined
    ? []
    : [{ current, otherEditions: editionsOf(papers, series).filter((paper) => paper !== current) }];
}

export function works(papers: readonly Paper[]): readonly Work[] {
  const standalone = papers.filter(isStandalone).map((current): Work => ({ current, otherEditions: [] }));
  const series = editionSeries.flatMap((name) => seriesWork(papers, name));
  return [...standalone, ...series].toSorted((a, b) => latestUpdateFirst(a.current, b.current));
}

export function supersession(papers: readonly Paper[], paper: Paper): Supersession | undefined {
  const newest = isEdition(paper) ? currentEdition(papers, paper.edition.series) : undefined;
  return isEdition(paper) && newest !== undefined && newest.status !== "draft" && highestVersionFirst(newest, paper) < 0
    ? { shown: paper, newest }
    : undefined;
}
