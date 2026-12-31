import { mathText } from "./math";
import { lastUpdated, paperPath, versionNumber, type Paper, type PaperTextPart } from "./paper";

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

type NoteLead = { readonly statusNotice: string | undefined; readonly edition: string | undefined };

function note(paper: Paper, updated: string, { statusNotice, edition }: NoteLead): string {
  const editionSentence = edition === undefined ? undefined : `${edition}.`;
  const version = [statusNotice, editionSentence, `Version ${versionNumber(paper)}, updated ${updated}`].filter(Boolean).join(" ");
  const accountable = paper.contributions?.accountable;
  return accountable === undefined ? version : `${version}. Accountable: ${accountable.name} (${accountable.role})`;
}

export function bibtex(paper: Paper, siteUrl: string, lead: NoteLead): string {
  const updated = lastUpdated(paper);
  const fields = [
    ["title", `{${bibtexEscape(paper.title)}}`],
    ["author", `{${bibtexEscape(paper.authors ?? "Stone Chess")}}`],
    ["year", updated.slice(0, 4)],
    ["howpublished", `\\url{${siteUrl}${paperPath(paper)}}`],
    ["note", bibtexEscape(note(paper, updated, lead))],
  ];
  const body = fields.map(([key, value]) => `  ${key} = {${value}}`).join(",\n");
  return `@misc{stonechess-${paper.slug},\n${body}\n}`;
}
