import type { ArchiveHref, PaperHref, ExternalHref, InlineCode, Link } from "@/content/site";


import type { BoardData } from "./board";
import type { MathNode } from "./math";
import type { EvidenceLicence } from "./provenance";
import type { ThresholdsBlock } from "./thresholds";
import type { ContextTypesBlock, TypeBitsBlock, TypeEntryBlock } from "./type-entry";
import type { PairsBlock } from "./type-pairs";

export type IsoDate = `${number}-${number}-${number}`;

export type PaperStatus = "draft" | "in-progress" | "complete";

export type PaperKind = "note" | "paper";

export type EvidenceRef = {
  readonly set: string;
  readonly file: string;
};

export type EvidenceSet = {
  readonly set: string;
  readonly licence: EvidenceLicence;
};

export type Strong = { readonly strong: string };

export type Cite = { readonly cite: string };

export type Ref = { readonly ref: string };

export type InlineMath = { readonly math: MathNode };

export type QuotedFigure = {
  readonly figure: string;
  readonly source: EvidenceRef;
};

export type CodeLink = InlineCode & { readonly href: ExternalHref };

export type PaperTextPart = string | Link | InlineCode | CodeLink | Strong | Cite | Ref | InlineMath | QuotedFigure;

export type PaperText = readonly PaperTextPart[];

export type Interval = readonly [low: number, high: number];

export type Bar = {
  readonly label: string;
  readonly value: number;
  readonly interval?: Interval;
};

export type ReferenceLine = {
  readonly label: string;
  readonly value: number;
};

export type BarChart = {
  readonly kind: "bars";
  readonly valueLabel: string;
  readonly unit: string;
  readonly bars: readonly [Bar, ...Bar[]];
  readonly reference?: ReferenceLine;
};

export type SeriesKind = "measured" | "reference";

export type Point = readonly [x: number, y: number, interval?: Interval];

export type Series = {
  readonly label: string;
  readonly kind: SeriesKind;
  readonly points: readonly [Point, Point, ...Point[]];
};

export type LineChart = {
  readonly kind: "lines";
  readonly xLabel: string;
  readonly yLabel: string;
  readonly unit: string;
  readonly series: readonly [Series, ...Series[]];
};

export type Chart = BarChart | LineChart;

export type FigureBlock = {
  readonly kind: "figure";
  readonly id: string;
  readonly caption: PaperText;
  readonly chart: Chart;
  readonly source: EvidenceRef;
};

export type Derivation = {
  readonly kind: "difference" | "relative-cut";
  readonly of: readonly [number, number];
  readonly label: string;
};

export type DerivedCell = {
  readonly value: string;
  readonly derivation: Derivation;
};

export type TableCell = string | DerivedCell;

export type TableBlock = {
  readonly kind: "table";
  readonly id: string;
  readonly caption: PaperText;
  readonly columns: readonly [string, ...string[]];
  readonly rows: readonly (readonly TableCell[])[];
  readonly source: EvidenceRef;
};

export type PendingBlock = {
  readonly kind: "pending";
  readonly what: PaperText;
  readonly rule: PaperText;
  readonly ruleFixed: IsoDate;
};

export type BoardScore = {
  readonly search: string;
  readonly score: PaperText;
};

export type ExampleBoard = BoardData & {
  readonly name: string;
  readonly scores?: readonly [BoardScore, ...BoardScore[]];
  readonly text: PaperText;
};

export type BoardsBlock = {
  readonly kind: "boards";
  readonly note: PaperText;
  readonly boards: readonly [ExampleBoard, ...ExampleBoard[]];
};

export type Block =
  | { readonly kind: "paragraph"; readonly text: PaperText }
  | { readonly kind: "list"; readonly items: readonly PaperText[]; readonly numbered?: true }
  | { readonly kind: "code"; readonly lines: readonly [string, ...string[]] }
  | { readonly kind: "equation"; readonly math: MathNode }
  | FigureBlock
  | TableBlock
  | BoardsBlock
  | PendingBlock
  | TypeEntryBlock
  | ContextTypesBlock
  | TypeBitsBlock
  | ThresholdsBlock
  | PairsBlock;

export type Section = {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly Block[];
  readonly subsections?: readonly Section[];
};

export type Reference = {
  readonly id: string;
  readonly authors: string;
  readonly title: string;
  readonly href: ExternalHref;
  readonly accessed: IsoDate;
};

export type Version = {
  readonly date: IsoDate;
  readonly summary: string;
};

export type AccountablePerson = {
  readonly name: string;
  readonly role: string;
  readonly statement: string;
};

export type Agent = {
  readonly name: string;
  readonly role: string;
  readonly model: string;
};

export type Credit = {
  readonly by: readonly [string, ...string[]];
  readonly work: readonly [string, ...string[]];
};

export type ModelRun = {
  readonly work: string;
  readonly model: string;
};

export type CreditGroup = {
  readonly context: string;
  readonly agents: readonly [Agent, ...Agent[]];
  readonly credits: readonly [Credit, ...Credit[]];
  readonly runs?: readonly [ModelRun, ...ModelRun[]];
};

export type Contributions = {
  readonly accountable: AccountablePerson;
  readonly disclosure: PaperText;
  readonly groups: readonly [CreditGroup, ...CreditGroup[]];
};

export const editionSeries = ["position-types"] as const;

export type EditionSeries = (typeof editionSeries)[number];

export type Edition = { readonly series: EditionSeries; readonly version: string };

type PaperContent = {
  readonly slug: string;
  readonly edition?: Edition;
  readonly kind: PaperKind;
  readonly title: string;
  readonly authors: string | undefined;
  readonly license: string | undefined;
  readonly contributions: Contributions | undefined;
  readonly abstract: PaperText;
  readonly findings: readonly PaperText[];
  readonly outlook: PaperText | undefined;
  readonly sections: readonly Section[];
  readonly appendices: readonly Section[];
  readonly evidence: readonly EvidenceSet[];
  readonly references: readonly Reference[];
  readonly versions: readonly [Version, ...Version[]];
};

export type DraftPaper = PaperContent & {
  readonly status: "draft";
  readonly published?: undefined;
};

export type PublishedPaper = PaperContent & {
  readonly status: Exclude<PaperStatus, "draft">;
  readonly published: IsoDate;
};

export type Paper = DraftPaper | PublishedPaper;

export const requiredSections = ["limits", "what-didnt-work"] as const;

export const pageIds = {
  abstract: "abstract",
  contributions: "contributions",
  references: "references",
  versions: "versions",
  cite: "cite",
} as const;

export function firstDrafted(paper: Paper): IsoDate {
  return paper.versions[0].date;
}

export function lastUpdated(paper: Paper): IsoDate {
  return paper.versions.at(-1)?.date ?? firstDrafted(paper);
}

export function versionNumber(paper: Paper): number {
  return paper.versions.length;
}

export function paperPath(paper: Paper): PaperHref {
  return `/archive/${paper.slug}`;
}

export function pdfPath(paper: Paper): ArchiveHref {
  return `/archive/${paper.slug}/paper.pdf`;
}

export function pdfFileName(paper: Paper): string {
  return `stone-chess-${paper.slug}.pdf`;
}

export function evidencePath(paper: Paper, source: EvidenceRef): ArchiveHref {
  return `/archive/${paper.slug}/evidence/${source.set}/${source.file}`;
}

export function provenancePath(paper: Paper, source: EvidenceRef): ArchiveHref {
  return evidencePath(paper, { set: source.set, file: provenanceFile });
}

export const provenanceFile = "provenance.json";

export function allSections(paper: Paper): readonly Section[] {
  return [...paper.sections, ...paper.appendices].flatMap((section) => [section, ...(section.subsections ?? [])]);
}

export function figures(paper: Paper): readonly (FigureBlock | TableBlock)[] {
  return allSections(paper).flatMap((section) =>
    section.blocks.filter((block): block is FigureBlock | TableBlock => block.kind === "figure" || block.kind === "table"),
  );
}

export function pendingBlocks(paper: Paper): readonly PendingBlock[] {
  return allSections(paper).flatMap((section) =>
    section.blocks.filter((block): block is PendingBlock => block.kind === "pending"),
  );
}

export function editionSlug(edition: Edition): string {
  return `${edition.series}-${edition.version}`;
}

function versionParts(version: string): readonly number[] {
  return version.split(".").map(Number);
}

function newerVersion(a: string, b: string): number {
  const [left, right] = [versionParts(a), versionParts(b)];
  return left.reduce((order, part, at) => order || part - (right[at] ?? 0), 0);
}

export function latestEdition(papers: readonly Paper[], series: EditionSeries): Paper | undefined {
  return papers
    .filter((paper) => paper.edition?.series === series)
    .toSorted((a, b) => newerVersion(b.edition?.version ?? "", a.edition?.version ?? ""))
    .at(0);
}
