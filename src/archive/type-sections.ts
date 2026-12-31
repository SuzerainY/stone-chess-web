import type { EvidenceRef, PaperText, Section } from "./paper";
import { type BoardRole, contextTypes, typeEntry, type TypeExamples, type TypeText } from "./type-entry";
import { listedType, type TypeList } from "./type-list";

export type TypeTheme = {
  readonly id: string;
  readonly title: string;
  readonly intro: PaperText;
  readonly bits: readonly [first: number, last: number];
};

export type ContextTheme = { readonly id: string; readonly title: string; readonly intro: PaperText };

export type TypeLayout = {
  readonly context: ContextTheme;
  readonly themes: readonly TypeTheme[];
  readonly hiddenNotes: readonly string[];
  readonly source?: EvidenceRef;
};

export type TypeTexts = ReadonlyMap<string, TypeText>;

function sourced<B extends { readonly source?: EvidenceRef }>(block: B, source: EvidenceRef | undefined): B {
  return source === undefined ? block : { ...block, source };
}

function themeSection(list: TypeList, examples: TypeExamples, layout: TypeLayout, theme: TypeTheme, texts: TypeTexts) {
  const [first, last] = theme.bits;
  const blocks = list.types
    .filter((type) => !type.context && type.bit >= first && type.bit <= last)
    .flatMap((type) => typeEntry(list, examples, type, texts.get(type.name) ?? {}, layout.hiddenNotes) ?? [])
    .map((block, at, all) => (at === all.length - 1 ? sourced(block, layout.source) : block));
  return { id: theme.id, title: theme.title, blocks: [{ kind: "paragraph" as const, text: theme.intro }, ...blocks] };
}

export function typeSections(
  list: TypeList,
  examples: TypeExamples,
  layout: TypeLayout,
  texts: TypeTexts,
): readonly Section[] {
  const found = contextTypes(list, examples, layout.hiddenNotes, texts);
  const context = found === undefined ? undefined : sourced(found, layout.source);
  const intro = { kind: "paragraph" as const, text: layout.context.intro };
  return [
    { id: layout.context.id, title: layout.context.title, blocks: context === undefined ? [intro] : [intro, context] },
    ...layout.themes.map((theme) => themeSection(list, examples, layout, theme, texts)),
  ];
}

function themeProblems(list: TypeList, layout: TypeLayout): readonly string[] {
  const themed = list.types.filter((type) => !type.context);
  const inTheme = (bit: number) => layout.themes.filter(({ bits: [first, last] }) => bit >= first && bit <= last);
  return [
    ...themed.filter((type) => inTheme(type.bit).length !== 1).map((type) => `${type.name} is not in exactly one theme`),
    ...layout.themes.filter(({ bits: [first, last] }) => first > last).map((theme) => `${theme.id} has its bits backwards`),
  ];
}

function noteLabels(list: TypeList): ReadonlySet<string> {
  return new Set(list.types.flatMap((type) => type.notes.map((note) => note.label)));
}

function textProblems(list: TypeList, examples: TypeExamples, name: string, text: TypeText): readonly string[] {
  const type = listedType(list, name);
  const labels = new Set(type?.notes.map((note) => note.label));
  const roles = new Set(examples.boards.filter((board) => board.type === name).map((board) => board.role));
  const captioned = Object.keys(text.captions ?? {}).filter((role) => !roles.has(role as BoardRole));
  return [
    ...(type === undefined ? [`the paper has text for ${name}, which the list does not hold`] : []),
    ...(text.replacesNotes ?? []).filter((label) => !labels.has(label)).map((label) => `${name} has no note ${label}`),
    ...captioned.map((role) => `${name} has a ${role} caption but no ${role} board`),
  ];
}

export function layoutProblems(list: TypeList, examples: TypeExamples, layout: TypeLayout, texts: TypeTexts) {
  const labels = noteLabels(list);
  return [
    ...themeProblems(list, layout),
    ...layout.hiddenNotes.filter((label) => !labels.has(label)).map((label) => `no type has a note ${label} to hide`),
    ...[...texts].flatMap(([name, text]) => textProblems(list, examples, name, text)),
  ];
}
