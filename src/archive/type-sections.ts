import type { Section } from "./paper";
import { contextTypes, typeEntry, type TypeExamples, type TypeText } from "./type-entry";
import { listedType, type TypeList } from "./type-list";

export type TypeTheme = {
  readonly id: string;
  readonly title: string;
  readonly bits: readonly [first: number, last: number];
};

export type ContextTheme = { readonly id: string; readonly title: string };

export type TypeLayout = {
  readonly context: ContextTheme;
  readonly themes: readonly TypeTheme[];
  readonly hiddenNotes: readonly string[];
};

export type TypeTexts = ReadonlyMap<string, TypeText>;

function themeSection(list: TypeList, examples: TypeExamples, layout: TypeLayout, theme: TypeTheme, texts: TypeTexts) {
  const [first, last] = theme.bits;
  const blocks = list.types
    .filter((type) => !type.context && type.bit >= first && type.bit <= last)
    .flatMap((type) => typeEntry(list, examples, type, texts.get(type.name) ?? {}, layout.hiddenNotes) ?? []);
  return { id: theme.id, title: theme.title, blocks };
}

export function typeSections(
  list: TypeList,
  examples: TypeExamples,
  layout: TypeLayout,
  texts: TypeTexts,
): readonly Section[] {
  const context = contextTypes(list, examples, layout.hiddenNotes);
  return [
    { id: layout.context.id, title: layout.context.title, blocks: context === undefined ? [] : [context] },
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
  const nearMiss = examples.boards.some((board) => board.type === name && board.role === "near-miss");
  return [
    ...(type === undefined ? [`the paper has text for ${name}, which the list does not hold`] : []),
    ...(text.replacesNotes ?? []).filter((label) => !labels.has(label)).map((label) => `${name} has no note ${label}`),
    ...(text.nearMiss !== undefined && !nearMiss ? [`${name} has a near-miss caption but no near miss`] : []),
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
