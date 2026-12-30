import type { PaperText, Section } from "./paper";
import { contextTypes, typeEntry, type TypeExamples } from "./type-entry";
import type { TypeList } from "./type-list";

export type TypeTheme = {
  readonly id: string;
  readonly title: string;
  readonly bits: readonly [first: number, last: number];
};

export type ContextTheme = { readonly id: string; readonly title: string };

export type TypeThemes = { readonly context: ContextTheme; readonly themes: readonly TypeTheme[] };

function themeSection(list: TypeList, examples: TypeExamples, theme: TypeTheme, limits: ReadonlyMap<string, PaperText>) {
  const [first, last] = theme.bits;
  const blocks = list.types
    .filter((type) => !type.context && type.bit >= first && type.bit <= last)
    .flatMap((type) => typeEntry(list, examples, type, limits.get(type.name)) ?? []);
  return { id: theme.id, title: theme.title, blocks };
}

export function typeSections(
  list: TypeList,
  examples: TypeExamples,
  themes: TypeThemes,
  limits: ReadonlyMap<string, PaperText>,
): readonly Section[] {
  const context = contextTypes(list, examples);
  return [
    { id: themes.context.id, title: themes.context.title, blocks: context === undefined ? [] : [context] },
    ...themes.themes.map((theme) => themeSection(list, examples, theme, limits)),
  ];
}

export function themeProblems(list: TypeList, themes: TypeThemes): readonly string[] {
  const themed = list.types.filter((type) => !type.context);
  const counts = themed.map((type) => themes.themes.filter(({ bits: [first, last] }) => type.bit >= first && type.bit <= last));
  return [
    ...themed.filter((_, at) => counts[at]?.length !== 1).map((type) => `${type.name} is not in exactly one theme`),
    ...themes.themes.filter(({ bits: [first, last] }) => first > last).map((theme) => `${theme.id} has its bits backwards`),
  ];
}
