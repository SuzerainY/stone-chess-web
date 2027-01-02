import { mathText } from "./math";
import { lastUpdated, paperPath, revisionNumber, type Paper, type PaperTextPart } from "./paper";

export function plainPart(part: PaperTextPart): string {
  if (typeof part === "string") {
    return part;
  }
  if ("label" in part) {
    return part.label;
  }
  if ("code" in part) {
    return part.code;
  }
  if ("strong" in part) {
    return part.strong;
  }
  if ("math" in part) {
    return mathText(part.math);
  }
  return "figure" in part ? part.figure : "";
}

export function plainText(parts: readonly PaperTextPart[]): string {
  return parts.map(plainPart).join("").replaceAll(/\s+/g, " ").trim();
}

function bibtexEscape(value: string): string {
  return value.replaceAll(/[\\{}]/g, "").replaceAll(/([&%$#_])/g, "\\$1");
}

export type CitationLead = { readonly title: string; readonly statusNotice: string | undefined };

function note(paper: Paper, updated: string, statusNotice: string | undefined): string {
  const revision = [statusNotice, `Revision ${revisionNumber(paper)}, updated ${updated}`].filter(Boolean).join(" ");
  const accountable = paper.contributions?.accountable;
  return accountable === undefined ? revision : `${revision}. Accountable: ${accountable.name} (${accountable.role})`;
}

export function bibtex(paper: Paper, siteUrl: string, { title, statusNotice }: CitationLead): string {
  const updated = lastUpdated(paper);
  const fields = [
    ["title", `{${bibtexEscape(title)}}`],
    ["author", `{${bibtexEscape(paper.authors ?? "Stone Chess")}}`],
    ["year", updated.slice(0, 4)],
    ["howpublished", `\\url{${siteUrl}${paperPath(paper)}}`],
    ["note", bibtexEscape(note(paper, updated, statusNotice))],
  ];
  const body = fields.map(([key, value]) => `  ${key} = {${value}}`).join(",\n");
  return `@misc{stonechess-${paper.slug},\n${body}\n}`;
}
