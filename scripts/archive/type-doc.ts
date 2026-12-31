import { join } from "node:path";

import { isKeyOf } from "@/lichess/json";
import type { ListedType, TypeFamily, TypeList, TypeNote, TypeRule } from "@/archive/type-list";

export type ToolType = { readonly bit: number; readonly name: string; readonly family: string; readonly context: boolean };

export type ToolList = { readonly list: string; readonly fingerprint: string; readonly types: readonly ToolType[] };

export type Release = { readonly list: string; readonly tag: string; readonly commit: string; readonly fingerprint: string };

export type DocType = {
  readonly bit: number;
  readonly name: string;
  readonly sentence: string;
  readonly rule: TypeRule;
  readonly notes: readonly TypeNote[];
  readonly familyText: string;
  readonly checked: string;
};

export type Synced = { readonly kind: "ok"; readonly list: TypeList } | { readonly kind: "error"; readonly problems: readonly string[] };

export const release2: Release = {
  list: "2.0.0",
  tag: "position-types-v2.0.0",
  commit: "afb31a52467c6cb880c16d64502910f95ae17013",
  fingerprint: "85c48c56ed92edd6cfb2260b7b6ad79ebe623b531893c82af1e113ceadb974c4",
};

const families: Readonly<Record<TypeFamily, true>> = {
  phase: true,
  men: true,
  material: true,
  queens: true,
  imbalance: true,
  ending: true,
  none: true,
};

const typesHeading = "## Types";
const headingPattern = /^### (\d+)\. ([a-z0-9-]+)$/;
const bulletPattern = /^- \*\*([^*]+):\*\* (.+)$/;
const itemPrefix = "  - ";
const ruleLabel = "Rule";
const familyLabel = "Family";
const checkedLabel = "Checked";

type Bullet = { readonly label: string; readonly text: string; readonly items: string[] };

function typesPart(doc: string): readonly string[] {
  const lines = doc.replaceAll("\r\n", "\n").split("\n");
  const start = lines.indexOf(typesHeading);
  const end = lines.findIndex((line, at) => at > start && line.startsWith("## "));
  return start < 0 || end < 0 ? [] : lines.slice(start + 1, end);
}

function sections(lines: readonly string[]): readonly (readonly string[])[] {
  return lines.reduce<string[][]>((found, line) => {
    if (line.startsWith("### ")) {
      found.push([line]);
    } else {
      found.at(-1)?.push(line);
    }
    return found;
  }, []);
}

function bullets(lines: readonly string[]): readonly Bullet[] | string {
  const found: Bullet[] = [];
  for (const line of lines) {
    const bullet = bulletPattern.exec(line);
    const last = found.at(-1);
    if (bullet?.[1] !== undefined && bullet[2] !== undefined) {
      found.push({ label: bullet[1], text: bullet[2], items: [] });
    } else if (line.startsWith(itemPrefix) && last !== undefined) {
      last.items.push(line.slice(itemPrefix.length));
    } else {
      return `unexpected line ${JSON.stringify(line)}`;
    }
  }
  return found;
}

function bulletText(found: readonly Bullet[], label: string): Bullet | undefined {
  return found.find((bullet) => bullet.label === label);
}

function docType(section: readonly string[]): DocType | string {
  const [heading, ...body] = section;
  const named = headingPattern.exec(heading ?? "");
  const content = body.filter((line) => line !== "");
  const firstBullet = content.findIndex((line) => line.startsWith("- "));
  const sentence = content.slice(0, firstBullet);
  const found = bullets(content.slice(firstBullet));
  if (named?.[1] === undefined || named[2] === undefined || sentence.length !== 1 || typeof found === "string") {
    return `${heading ?? "a section"}: ${typeof found === "string" ? found : "needs a heading, one sentence and bullets"}`;
  }
  const [rule, family, checked] = [ruleLabel, familyLabel, checkedLabel].map((label) => bulletText(found, label));
  if (rule === undefined || family === undefined || checked === undefined) {
    return `${heading}: needs a Rule, a Family and a Checked line`;
  }
  const notes = found
    .filter((bullet) => ![ruleLabel, familyLabel, checkedLabel].includes(bullet.label))
    .map(({ label, text }) => ({ label, text }));
  return {
    bit: Number(named[1]),
    name: named[2],
    sentence: sentence[0] ?? "",
    rule: { text: rule.text, items: rule.items },
    notes,
    familyText: family.text,
    checked: checked.text,
  };
}

export function docTypes(doc: string): { readonly types: readonly DocType[]; readonly problems: readonly string[] } {
  const parsed = sections(typesPart(doc)).map(docType);
  const problems = parsed.filter((entry): entry is string => typeof entry === "string");
  return {
    types: parsed.filter((entry): entry is DocType => typeof entry !== "string"),
    problems: parsed.length === 0 ? ["no ## Types section with ### types"] : problems,
  };
}

function familyOf(type: ToolType): TypeFamily | undefined {
  return isKeyOf(families, type.family) ? type.family : undefined;
}

function mismatches(tool: ToolList, doc: readonly DocType[], release: Release): readonly string[] {
  const names = (types: readonly { bit: number; name: string }[]) => types.map((type) => `${type.bit}. ${type.name}`);
  return [
    ...(tool.list === release.list ? [] : [`the program's list is ${tool.list}, not ${release.list}`]),
    ...(tool.fingerprint === release.fingerprint ? [] : [`the program's fingerprint is ${tool.fingerprint}`]),
    ...(names(tool.types).join("\n") === names(doc).join("\n") ? [] : ["the program and the document name different types or bits"]),
    ...tool.types.filter((type) => familyOf(type) === undefined).map((type) => `${type.name} has an unknown family`),
  ];
}

export function syncedList(tool: ToolList, doc: string, release: Release): Synced {
  const documented = docTypes(doc);
  const problems = [
    ...documented.problems,
    ...(documented.problems.length === 0 ? mismatches(tool, documented.types, release) : []),
  ];
  if (problems.length > 0) {
    return { kind: "error", problems };
  }
  const byBit = new Map(documented.types.map((type) => [type.bit, type]));
  const types: ListedType[] = tool.types.flatMap((type) => {
    const documentedType = byBit.get(type.bit);
    const family = familyOf(type);
    return documentedType === undefined || family === undefined ? [] : [{ ...documentedType, family, context: type.context }];
  });
  return {
    kind: "ok",
    list: { list: release.list, fingerprint: release.fingerprint, tag: release.tag, commit: release.commit, types },
  };
}

export function listFileText(list: TypeList): string {
  return `${JSON.stringify(list, null, 2)}\n`;
}

export function listFile(list: string): string {
  return join(process.cwd(), "src", "content", "papers", "position-types", `list-${list}.json`);
}
