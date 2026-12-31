import type { PaperText } from "./paper";

export type TypeFamily = "phase" | "men" | "material" | "queens" | "imbalance" | "ending" | "none";

export type TypeRule = { readonly text: string; readonly items: readonly string[] };

export type TypeNote = { readonly label: string; readonly text: string };

export type ListedType = {
  readonly bit: number;
  readonly name: string;
  readonly family: TypeFamily;
  readonly context: boolean;
  readonly sentence: string;
  readonly rule: TypeRule;
  readonly notes: readonly TypeNote[];
  readonly familyText: string;
  readonly checked: string;
};

export type TypeList = {
  readonly list: string;
  readonly fingerprint: string;
  readonly tag: string;
  readonly commit: string;
  readonly types: readonly ListedType[];
};

export const judgmentCheck = "by code, and blind-checked as a judgment type.";

export function listedType(list: TypeList, name: string): ListedType | undefined {
  return list.types.find((type) => type.name === name);
}

export function contextNames(list: TypeList): ReadonlySet<string> {
  return new Set(list.types.filter((type) => type.context).map((type) => type.name));
}

export function isJudgmentType(type: ListedType): boolean {
  return type.checked === judgmentCheck;
}

export function listText(text: string): PaperText {
  return text.split("`").flatMap((piece, at) => (piece === "" ? [] : [at % 2 === 1 ? { code: piece } : piece]));
}
