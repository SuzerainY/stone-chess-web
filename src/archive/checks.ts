import { createHash } from "node:crypto";

import { labels } from "./labels";
import {
  figures,
  pageIds,
  pendingBlocks,
  provenanceFile,
  requiredSections,
  type AgentContribution,
  type Block,
  type Contributions,
  type EvidenceRef,
  type Paper,
  type PaperText,
  type PaperTextPart,
  type QuotedFigure,
} from "./paper";
import { parseProvenance, type Provenance } from "./provenance";

export type EvidenceReader = (source: EvidenceRef) => Buffer | undefined;

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const machinePath = /(^|[\s"'(=])([A-Za-z]:[\\/]|\/Users\/|\/home\/)/;
const knownRoutes: readonly string[] = ["/", "/play", "/archive"];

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
    case "pending":
      return [block.what, block.rule];
  }
}

function allParts(paper: Paper): readonly PaperTextPart[] {
  const texts = [paper.abstract, ...paper.sections.flatMap((section) => section.blocks.flatMap(blockTexts))];
  return texts.flat();
}

function partsWith<K extends string>(parts: readonly PaperTextPart[], key: K) {
  return parts.filter((part): part is Extract<PaperTextPart, Record<K, unknown>> => typeof part === "object" && key in part);
}

function duplicates(values: readonly string[]): readonly string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

const blank = (value: string) => value.trim() === "";

function agentProblems(agent: AgentContribution, index: number): string[] {
  const fields = { name: agent.name, role: agent.role, model: agent.model, description: agent.work };
  return Object.entries(fields)
    .filter(([, value]) => blank(value))
    .map(([field]) => `AI contribution ${index + 1} has no ${field}`);
}

function contributionProblems(contributions: Contributions): string[] {
  return [
    ...(blank(contributions.accountable.name) ? ["the contribution statement names the accountable person"] : []),
    ...contributions.agents.flatMap(agentProblems),
  ];
}

function metadataProblems(paper: Paper): string[] {
  const draft = paper.status === "draft";
  const dates = paper.versions.map((version) => version.date);
  return [
    ...(slugPattern.test(paper.slug) ? [] : [`slug ${paper.slug} is not lower-case words joined by hyphens`]),
    ...(paper.title.trim() === "" ? ["the title is empty"] : []),
    ...(paper.abstract.length === 0 ? ["the abstract is empty"] : []),
    ...(paper.abstract.some((part) => typeof part === "object" && ("cite" in part || "ref" in part))
      ? ["the abstract cites or refers, which a feed or an index cannot show"]
      : []),
    ...(draft || paper.authors !== undefined ? [] : ["a paper past draft names its authors"]),
    ...(draft || paper.license !== undefined ? [] : ["a paper past draft states its licence"]),
    ...(draft || paper.contributions !== undefined ? [] : ["a paper past draft has a contribution statement"]),
    ...(paper.contributions === undefined ? [] : contributionProblems(paper.contributions)),
    ...dates.filter((date) => !isDate(date)).map((date) => `version date ${date} is not a date`),
    ...(dates.every((date, index) => index === 0 || (dates[index - 1] ?? date) <= date)
      ? []
      : ["versions are not in date order"]),
    ...paper.versions.filter((version) => version.summary.trim() === "").map((v) => `version ${v.date} has no summary`),
  ];
}

function structureProblems(paper: Paper): string[] {
  const sectionIds = paper.sections.map((section) => section.id);
  const blockIds = figures(paper).map((block) => block.id);
  const pending = pendingBlocks(paper);
  return [
    ...requiredSections.filter((id) => !sectionIds.includes(id)).map((id) => `the required section ${id} is missing`),
    ...duplicates([...sectionIds, ...blockIds, ...Object.values(pageIds)]).map((id) => `the id ${id} is used twice`),
    ...duplicates(paper.references.map((reference) => reference.id)).map((id) => `reference ${id} is listed twice`),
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
  const hashed = [provenance.program, ...provenance.outputs];
  return hashed.flatMap(({ file, sha256: expected }) => {
    const content = read({ set, file });
    if (content === undefined) {
      return [`${set}/${file} is listed in its provenance but missing`];
    }
    return sha256(content) === expected ? [] : [`${set}/${file} does not match its SHA-256 in the provenance`];
  });
}

function provenanceProblems(set: string, read: EvidenceReader): string[] {
  const source = read({ set, file: provenanceFile });
  const provenance = source === undefined ? undefined : parseProvenance(source.toString("utf8"));
  if (provenance === undefined) {
    return [`${set}/${provenanceFile} is missing or incomplete`];
  }
  const texts = [source, ...[provenance.program, ...provenance.outputs].map(({ file }) => read({ set, file }))];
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

function quoted(source: EvidenceRef, quotes: readonly string[], read: EvidenceReader): string[] {
  const text = read(source)?.toString("utf8") ?? "";
  return quotes.filter((quote) => !text.includes(quote)).map((quote) => `"${quote}" is not in ${source.file}`);
}

function evidenceProblems(paper: Paper, parts: readonly PaperTextPart[], read: EvidenceReader): string[] {
  const blocks = figures(paper);
  const quotes: readonly QuotedFigure[] = partsWith(parts, "figure");
  const sources = [...blocks.map((block) => block.source), ...quotes.map((quote) => quote.source)];
  const sets = [...new Set(sources.map((source) => source.set))];
  const cells = blocks.flatMap((block) =>
    block.kind === "table" ? [{ source: block.source, quotes: block.rows.flat().filter((c) => /\d/.test(c)) }] : [],
  );
  return [
    ...sets.flatMap((set) => provenanceProblems(set, read)),
    ...sources.flatMap((source) => listedProblems(source, read)),
    ...quotes.flatMap((quote) => quoted(quote.source, [quote.figure], read)),
    ...cells.flatMap((cell) => quoted(cell.source, cell.quotes, read)),
  ];
}

function chartProblems(paper: Paper): string[] {
  return figures(paper).flatMap((block) => {
    if (block.kind !== "figure" || block.chart.kind !== "bars") {
      return [];
    }
    return block.chart.bars
      .filter(({ value, interval }) => interval !== undefined && !(interval[0] <= value && value <= interval[1]))
      .map((bar) => `${block.id}: the interval of ${bar.label} does not contain its value`);
  });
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
    ...(machinePath.test(JSON.stringify(paper)) ? ["the paper holds a machine path"] : []),
  ];
}
