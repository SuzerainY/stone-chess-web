import { createHash } from "node:crypto";

import { boardDataProblems } from "./board";
import { follows, isDerived } from "./derivation";
import { labels } from "./labels";
import {
  allSections,
  figures,
  pageIds,
  pendingBlocks,
  provenanceFile,
  requiredSections,
  type Agent,
  type Block,
  type Chart,
  type Contributions,
  type CreditGroup,
  type EvidenceRef,
  editionSlug,
  type ExampleBoard,
  type FigureBlock,
  type Interval,
  type Paper,
  type PaperText,
  type PaperTextPart,
  type QuotedFigure,
  type TableBlock,
  type TableCell,
} from "./paper";
import { paperJson } from "./pdf";
import { parseProvenance, type Provenance } from "./provenance";
import { boardLabel, positionProblems, type TypeBoard } from "./type-entry";

export type EvidenceReader = (source: EvidenceRef) => Buffer | undefined;

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const versionPattern = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const machinePath = /(^|[\s"'(=])([A-Za-z]:[\\/]|\/Users\/|\/home\/)/;
const knownRoutes: readonly string[] = ["/", "/play", "/archive"];

function slugFits(paper: Paper): boolean {
  return paper.edition === undefined ? slugPattern.test(paper.slug) : paper.slug === editionSlug(paper.edition);
}

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function blockTexts(block: Block): readonly PaperText[] {
  switch (block.kind) {
    case "paragraph":
      return [block.text];
    case "list":
      return block.items;
    case "equation":
      return [];
    case "figure":
    case "table":
      return [block.caption];
    case "boards":
      return [block.note, ...block.boards.flatMap((board) => [board.text, ...(board.scores ?? []).map((row) => row.score)])];
    case "pending":
      return [block.what, block.rule];
    case "code":
      return [];
    case "type-entry":
      return [block.limits, ...Object.values(block.captions)].filter((text) => text !== undefined);
    case "context-types":
      return [...block.limits.values()];
    case "type-bits":
      return [];
    case "thresholds":
      return block.closing === undefined ? [] : [block.closing];
    case "type-pairs":
      return block.note === undefined ? [] : [block.note];
  }
}

function allParts(paper: Paper): readonly PaperTextPart[] {
  const texts = [
    paper.abstract,
    ...paper.findings,
    ...(paper.outlook === undefined ? [] : [paper.outlook]),
    ...allSections(paper).flatMap((section) => section.blocks.flatMap(blockTexts)),
    paper.contributions?.disclosure ?? [],
  ];
  return texts.flat();
}

function partsWith<K extends string>(parts: readonly PaperTextPart[], key: K) {
  return parts.filter((part): part is Extract<PaperTextPart, Record<K, unknown>> => typeof part === "object" && key in part);
}

function duplicates(values: readonly string[]): readonly string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

const blank = (value: string) => value.trim() === "";

function agentProblems(context: string, agent: Agent, index: number): string[] {
  const fields = { name: agent.name, role: agent.role, model: agent.model };
  return Object.entries(fields)
    .filter(([, value]) => blank(value))
    .map(([field]) => `${context}: AI contribution ${index + 1} has no ${field}`);
}

function groupProblems({ context, agents, credits, runs }: CreditGroup): string[] {
  const names = agents.map((agent) => agent.name);
  const credited = new Set(credits.flatMap((credit) => credit.by));
  return [
    ...agents.flatMap((agent, index) => agentProblems(context, agent, index)),
    ...[...credited].filter((name) => !names.includes(name)).map((name) => `${context}: ${name} is credited but not listed`),
    ...names
      .filter((name) => !blank(name) && !credited.has(name))
      .map((name) => `${context}: ${name} has no description of work`),
    ...(credits.some((credit) => credit.work.some(blank)) ? [`${context}: a credited piece of work is blank`] : []),
    ...((runs ?? []).some((run) => blank(run.work) || blank(run.model)) ? [`${context}: a model run is blank`] : []),
    ...duplicates(names).map((name) => `${context}: ${name} is listed twice`),
    ...duplicates(credits.map((credit) => credit.by.join(" and "))).map((by) => `${context}: ${by} is credited twice`),
  ];
}

function contributionProblems(contributions: Contributions): string[] {
  const { accountable } = contributions;
  return [
    ...(blank(accountable.name) ? ["the contribution statement names the accountable person"] : []),
    ...(blank(accountable.statement) ? ["the contribution statement says what the accountable person did"] : []),
    ...(contributions.disclosure.length === 0 ? ["the contribution statement says what the AI agents are"] : []),
    ...contributions.groups.flatMap(groupProblems),
    ...duplicates(contributions.groups.map((group) => group.context)).map((context) => `${context} is listed twice`),
  ];
}

function publicationProblems(paper: Paper): string[] {
  return paper.published === undefined || paper.revisions.some((revision) => revision.date === paper.published)
    ? []
    : [`no revision is dated ${paper.published}, the day the paper was published`];
}

function metadataProblems(paper: Paper): string[] {
  const draft = paper.status === "draft";
  const dates = paper.revisions.map((revision) => revision.date);
  return [
    ...(slugPattern.test(paper.slug) || paper.edition !== undefined ? [] : [`slug ${paper.slug} is not lower-case words joined by hyphens`]),
    ...(paper.title.trim() === "" ? ["the title is empty"] : []),
    ...(paper.abstract.length === 0 ? ["the abstract is empty"] : []),
    ...(paper.abstract.some((part) => typeof part === "object" && ("cite" in part || "ref" in part))
      ? ["the abstract cites or refers, which a feed or an index cannot show"]
      : []),
    ...(draft || paper.authors !== undefined ? [] : ["a paper past draft names its authors"]),
    ...(draft || paper.license !== undefined ? [] : ["a paper past draft states its licence"]),
    ...(draft || paper.contributions !== undefined ? [] : ["a paper past draft has a contribution statement"]),
    ...(paper.contributions === undefined ? [] : contributionProblems(paper.contributions)),
    ...dates.filter((date) => !isDate(date)).map((date) => `revision date ${date} is not a date`),
    ...(dates.every((date, index) => index === 0 || (dates[index - 1] ?? date) <= date)
      ? []
      : ["revisions are not in date order"]),
    ...publicationProblems(paper),
    ...paper.revisions.filter((revision) => revision.summary.trim() === "").map((r) => `revision ${r.date} has no summary`),
  ];
}

function boardProblem(board: ExampleBoard): readonly string[] {
  return boardDataProblems(board).map((problem) => `the board of ${board.name} ${problem}`);
}

function boardProblems(paper: Paper): string[] {
  return allSections(paper)
    .flatMap((section) => section.blocks)
    .flatMap((block) => (block.kind === "boards" ? block.boards : []))
    .flatMap(boardProblem);
}

const typedKinds: ReadonlySet<Block["kind"]> = new Set(["type-entry", "context-types", "type-bits", "thresholds", "type-pairs"]);

function typeBoards(block: Block): readonly TypeBoard[] {
  return block.kind === "type-entry" || block.kind === "context-types" ? block.boards : [];
}

function editionProblems(paper: Paper): string[] {
  const boards = allSections(paper).flatMap((section) => section.blocks.flatMap(typeBoards));
  const typed = allSections(paper).some((section) => section.blocks.some((block) => typedKinds.has(block.kind)));
  return [
    ...(slugFits(paper) ? [] : ["an edition's slug must be its series and version"]),
    ...(paper.edition === undefined || versionPattern.test(paper.edition.version) ? [] : ["an edition's version must be major.minor.patch"]),
    ...(typed && paper.edition === undefined ? ["a paper of position types must be an edition of its list"] : []),
    ...boards.flatMap((board) => positionProblems(board).map((problem) => `the board ${boardLabel(board)} ${problem}`)),
  ];
}

function structureProblems(paper: Paper): string[] {
  const sectionIds = allSections(paper).map((section) => section.id);
  const bodyIds = paper.sections.map((section) => section.id);
  const blockIds = figures(paper).map((block) => block.id);
  const pending = pendingBlocks(paper);
  return [
    ...requiredSections.filter((id) => !bodyIds.includes(id)).map((id) => `the required section ${id} is missing`),
    ...duplicates([...sectionIds, ...blockIds, ...Object.values(pageIds)]).map((id) => `the id ${id} is used twice`),
    ...duplicates(paper.references.map((reference) => reference.id)).map((id) => `reference ${id} is listed twice`),
    ...boardProblems(paper),
    ...editionProblems(paper),
    ...(paper.status === "complete" && pending.length > 0 ? ["a complete paper still has pending results"] : []),
    ...pending.filter((block) => !isDate(block.ruleFixed)).map((block) => `pending rule date ${block.ruleFixed}`),
    ...paper.references.filter((reference) => !isDate(reference.accessed)).map((r) => `reference ${r.id} access date`),
  ];
}

function linkProblems(paper: Paper, parts: readonly PaperTextPart[]): string[] {
  const ids = new Set(labels(paper).keys());
  const hrefs = partsWith(parts, "href").map((link) => link.href);
  const inPage = hrefs.filter((href) => href.startsWith("#")).map((href) => href.slice(1));
  const routes = hrefs.filter((href) => href.startsWith("/") && !href.startsWith("/archive/"));
  return [
    ...inPage.filter((id) => !ids.has(id)).map((id) => `the link #${id} points at no section, figure or table`),
    ...routes.filter((href) => !knownRoutes.includes(href)).map((href) => `the link ${href} is not a route`),
  ];
}

function referenceProblems(paper: Paper, parts: readonly PaperTextPart[]): string[] {
  const ids = new Set(labels(paper).keys());
  const refs = partsWith(parts, "ref").map((part) => part.ref);
  const cites = partsWith(parts, "cite").map((part) => part.cite);
  const references = paper.references.map((reference) => reference.id);
  return [
    ...refs.filter((id) => !ids.has(id)).map((id) => `the reference to ${id} points at nothing`),
    ...cites.filter((id) => !references.includes(id)).map((id) => `the citation ${id} is not in the references`),
    ...figures(paper)
      .filter((block) => !refs.includes(block.id))
      .map((block) => `${block.id} is never referred to in the text`),
    ...references.filter((id) => !cites.includes(id)).map((id) => `reference ${id} is never cited`),
  ];
}

function sha256(content: Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function hashProblems(set: string, provenance: Provenance, read: EvidenceReader): string[] {
  const hashed = [...provenance.programs, ...provenance.outputs];
  return hashed.flatMap(({ file, sha256: expected }) => {
    const content = read({ set, file });
    if (content === undefined) {
      return [`${set}/${file} is listed in its provenance but missing`];
    }
    return sha256(content) === expected ? [] : [`${set}/${file} does not match its SHA-256 in the provenance`];
  });
}

export function provenanceProblems(set: string, read: EvidenceReader): string[] {
  const source = read({ set, file: provenanceFile });
  const provenance = source === undefined ? undefined : parseProvenance(source.toString("utf8"));
  if (provenance === undefined) {
    return [`${set}/${provenanceFile} is missing or incomplete`];
  }
  const texts = [source, ...[...provenance.programs, ...provenance.outputs].map(({ file }) => read({ set, file }))];
  return [
    ...hashProblems(set, provenance, read),
    ...(texts.some((text) => text !== undefined && machinePath.test(text.toString("utf8")))
      ? [`${set} holds a machine path`]
      : []),
  ];
}

function listedProblems(source: EvidenceRef, read: EvidenceReader): string[] {
  const provenance = parseProvenance(read({ set: source.set, file: provenanceFile })?.toString("utf8") ?? "");
  const listed = provenance === undefined ? [] : provenance.outputs.map((output) => output.file);
  return listed.includes(source.file) ? [] : [`${source.set}/${source.file} is not an output in its provenance`];
}

const numberPattern = /\d[\d,]*(?:\.\d+)?/g;

function numbersIn(text: string): readonly number[] {
  return [...text.matchAll(numberPattern)].map(([token]) => Number(token.replaceAll(",", "")));
}

function chartNumbers(chart: Chart): readonly number[] {
  if (chart.kind === "bars") {
    const bars = chart.bars.flatMap((bar) => [bar.value, ...(bar.interval ?? [])]);
    return [...bars, ...(chart.reference === undefined ? [] : [chart.reference.value])];
  }
  return chart.series.flatMap((series) => series.points.flatMap(([x, y, interval]) => [x, y, ...(interval ?? [])]));
}

const cellNumbers = (cell: TableCell): readonly number[] => (isDerived(cell) ? cell.derivation.of : numbersIn(cell));

function blockNumbers(block: FigureBlock | TableBlock): readonly number[] {
  return block.kind === "figure" ? chartNumbers(block.chart) : block.rows.flat().flatMap(cellNumbers);
}

function derivationProblems(paper: Paper): string[] {
  return figures(paper).flatMap((block) =>
    block.kind === "table"
      ? block.rows
          .flat()
          .filter(isDerived)
          .filter((cell) => !follows(cell))
          .map((cell) => `${block.id}: ${cell.value} does not follow from its derivation`)
      : [],
  );
}

function numberProblems(block: FigureBlock | TableBlock, read: EvidenceReader): string[] {
  const found = new Set(numbersIn(read(block.source)?.toString("utf8") ?? ""));
  const missing = [...new Set(blockNumbers(block).map(Math.abs))].filter((value) => !found.has(value));
  return missing.map((value) => `${block.id}: ${value} is not in ${block.source.file}`);
}

function licenceProblems(paper: Paper, sets: readonly string[], read: EvidenceReader): string[] {
  const declared = new Map(paper.evidence.map((entry) => [entry.set, entry.licence]));
  const stated = (set: string) => parseProvenance(read({ set, file: provenanceFile })?.toString("utf8") ?? "")?.licence;
  const differs = (set: string) => {
    const [paperLicence, provenanceLicence] = [declared.get(set), stated(set)];
    return provenanceLicence !== undefined && JSON.stringify(paperLicence) !== JSON.stringify(provenanceLicence);
  };
  return [
    ...sets.filter((set) => !declared.has(set)).map((set) => `evidence set ${set} has no licence on the page`),
    ...[...declared.keys()].filter((set) => !sets.includes(set)).map((set) => `evidence set ${set} is never used`),
    ...sets.filter((set) => declared.has(set) && differs(set)).map((set) => `${set}: page and provenance licences differ`),
  ];
}

const ungrouped = (quote: string) => quote.replaceAll(/(?<=\d),(?=\d{3}(?!\d))/g, "");

function quoted(source: EvidenceRef, quotes: readonly string[], read: EvidenceReader): string[] {
  const text = read(source)?.toString("utf8") ?? "";
  return quotes
    .filter((quote) => !text.includes(quote) && !text.includes(ungrouped(quote)))
    .map((quote) => `"${quote}" is not in ${source.file}`);
}

function typedSources(block: Block): readonly EvidenceRef[] {
  if (block.kind === "thresholds") {
    return block.evidence === undefined ? [] : [block.evidence.steps, block.evidence.limits];
  }
  if (block.kind === "type-pairs") {
    return [block.source];
  }
  return (block.kind === "type-entry" || block.kind === "context-types") && block.source !== undefined ? [block.source] : [];
}

function boardSources(paper: Paper): readonly EvidenceRef[] {
  return allSections(paper)
    .flatMap((section) => section.blocks)
    .flatMap(typedSources);
}

function linkedSources(paper: Paper, parts: readonly PaperTextPart[]): readonly EvidenceRef[] {
  const folder = `/archive/${paper.slug}/evidence/`;
  return partsWith(parts, "href")
    .map((link) => link.href)
    .filter((href) => href.startsWith(folder))
    .map((href) => href.slice(folder.length).split("/"))
    .flatMap(([set = "", ...file]) => (file.length === 0 ? [] : [{ set, file: file.join("/") }]));
}

function evidenceProblems(paper: Paper, parts: readonly PaperTextPart[], read: EvidenceReader): string[] {
  const blocks = figures(paper);
  const quotes: readonly QuotedFigure[] = partsWith(parts, "figure");
  const sources = [
    ...blocks.map((block) => block.source),
    ...quotes.map((quote) => quote.source),
    ...boardSources(paper),
    ...linkedSources(paper, parts),
  ];
  const sets = [...new Set(sources.map((source) => source.set))];
  return [
    ...sets.flatMap((set) => provenanceProblems(set, read)),
    ...licenceProblems(paper, sets, read),
    ...sources.flatMap((source) => listedProblems(source, read)),
    ...quotes.flatMap((quote) => quoted(quote.source, [quote.figure], read)),
    ...blocks.flatMap((block) => numberProblems(block, read)),
  ];
}

const outside = (value: number, interval: Interval | undefined) =>
  interval !== undefined && !(interval[0] <= value && value <= interval[1]);

function intervalProblems(chart: Chart): readonly string[] {
  if (chart.kind === "bars") {
    return chart.bars.filter((bar) => outside(bar.value, bar.interval)).map((bar) => bar.label);
  }
  return chart.series.flatMap((series) =>
    series.points.filter(([, y, interval]) => outside(y, interval)).map(([x]) => `${series.label} at ${x}`),
  );
}

function chartProblems(paper: Paper): string[] {
  return figures(paper).flatMap((block) =>
    block.kind === "figure"
      ? intervalProblems(block.chart).map((label) => `${block.id}: the interval of ${label} does not contain its value`)
      : [],
  );
}

export function paperProblems(paper: Paper, read: EvidenceReader): readonly string[] {
  const parts = allParts(paper);
  return [
    ...metadataProblems(paper),
    ...structureProblems(paper),
    ...linkProblems(paper, parts),
    ...referenceProblems(paper, parts),
    ...evidenceProblems(paper, parts, read),
    ...chartProblems(paper),
    ...derivationProblems(paper),
    ...(machinePath.test(paperJson(paper)) ? ["the paper holds a machine path"] : []),
  ];
}
