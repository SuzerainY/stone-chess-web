import type { EvidenceRef, PaperText } from "./paper";
import type { FixedLimit, StepCount, TypeCounts } from "./type-counts";
import type { TypeLayout } from "./type-sections";
import { listedType, type TypeFamily, type TypeList } from "./type-list";

export type Side = "tighter" | "looser";

export type StepCell = {
  readonly kind: "counted";
  readonly step: StepCount;
  readonly label: string;
  readonly reason: string | undefined;
};

export type FixedCell = {
  readonly kind: "fixed";
  readonly limit: FixedLimit;
  readonly label: string;
};

export type Cell = StepCell | FixedCell;

export type LimitStrip = {
  readonly type: string;
  readonly clause: string;
  readonly now: string;
  readonly heading: string;
  readonly label: string;
  readonly published: number;
  readonly total: number;
  readonly tighter: Cell | undefined;
  readonly looser: Cell | undefined;
};

export type ThresholdGroup =
  | { readonly kind: "limit"; readonly strip: LimitStrip }
  | { readonly kind: "edge"; readonly family: TypeFamily; readonly now: string; readonly strips: readonly LimitStrip[] };

export type ClosingText = { readonly text: PaperText; readonly struck: Readonly<Record<string, number>> };

export type ThresholdWords = {
  readonly labels: Readonly<Record<string, string>>;
  readonly headings: Readonly<Record<string, string>>;
  readonly closing: Readonly<Record<string, ClosingText>>;
  readonly sizeOnly: readonly string[];
  readonly notes: Readonly<Record<string, string>>;
  readonly unsaid: readonly string[];
};

export type ThresholdSources = { readonly steps: EvidenceRef; readonly limits: EvidenceRef };

export type ThresholdsBlock = {
  readonly kind: "thresholds";
  readonly theme: string;
  readonly groups: readonly ThresholdGroup[];
  readonly quiet: number;
  readonly notMoved: number;
  readonly closing: PaperText | undefined;
  readonly evidence?: ThresholdSources;
};

export const printFactor = { up: [3, 2], down: [2, 3] } as const;

export const limitKey = (limit: { type: string; clause: string; now: string }) =>
  `${limit.type} | ${limit.clause} | ${limit.now}`;

export const stepKey = (step: { type: string; clause: string; now: string; to: string }) => `${limitKey(step)} | ${step.to}`;

export function crosses(step: StepCount): boolean {
  const [upTop, upBottom] = printFactor.up;
  const [downTop, downBottom] = printFactor.down;
  return step.stepped * upBottom >= step.published * upTop || step.stepped * downBottom <= step.published * downTop;
}

export const ratio = (step: StepCount): number | undefined =>
  step.published === 0 ? undefined : step.stepped / step.published;

const isEdge = (step: StepCount) => step.to.startsWith("edge at ");

function familyOf(list: TypeList, type: string): TypeFamily {
  return listedType(list, type)?.family ?? "none";
}

function groupKey(list: TypeList, step: StepCount): string {
  return isEdge(step) ? `edge | ${familyOf(list, step.type)} | ${step.now}` : limitKey(step);
}

export function groupSteps(list: TypeList, steps: readonly StepCount[]): ReadonlyMap<string, readonly StepCount[]> {
  const groups = new Map<string, StepCount[]>();
  for (const step of steps) {
    const key = groupKey(list, step);
    groups.set(key, [...(groups.get(key) ?? []), step]);
  }
  return groups;
}

export function printed(steps: readonly StepCount[]): boolean {
  return steps.some((step) => crosses(step) || !step.sameType);
}

const sideOf = (looser: boolean): Side => (looser ? "looser" : "tighter");

function fixedSide(limit: FixedLimit): Side | undefined {
  return limit.direction === "none" ? undefined : limit.direction;
}

type Labels = ThresholdWords["labels"];

function pageReason(step: StepCount, words: ThresholdWords): string | undefined {
  const key = stepKey(step);
  const hidden = words.unsaid.includes(key) || words.sizeOnly.includes(step.reason);
  return words.notes[key] ?? (hidden ? undefined : step.reason);
}

function stepCell(steps: readonly StepCount[], side: Side, words: ThresholdWords): StepCell | undefined {
  const step = steps.find((candidate) => sideOf(candidate.looser) === side);
  return step === undefined
    ? undefined
    : {
        kind: "counted",
        step,
        label: words.labels[stepKey(step)] ?? stepKey(step),
        reason: pageReason(step, words),
      };
}

function fixedCell(fixed: readonly FixedLimit[], side: Side, labels: Labels): FixedCell | undefined {
  const limit = fixed.find((candidate) => fixedSide(candidate) === side);
  return limit === undefined ? undefined : { kind: "fixed", limit, label: labels[stepKey(limit)] ?? stepKey(limit) };
}

function strip(steps: readonly [StepCount, ...StepCount[]], fixed: readonly FixedLimit[], words: ThresholdWords): LimitStrip {
  const [first] = steps;
  const { labels } = words;
  const joined = fixed.filter((limit) => limitKey(limit) === limitKey(first));
  const cell = (side: Side) => stepCell(steps, side, words) ?? fixedCell(joined, side, labels);
  return {
    type: first.type,
    clause: first.clause,
    now: first.now,
    heading: words.headings[limitKey(first)] ?? first.clause,
    label: labels[limitKey(first)] ?? limitKey(first),
    published: first.published,
    total: first.total,
    tighter: cell("tighter"),
    looser: cell("looser"),
  };
}

function byType(steps: readonly StepCount[]): readonly (readonly [StepCount, ...StepCount[]])[] {
  const types = [...new Set(steps.map((step) => step.type))];
  return types.flatMap((type) => {
    const [first, ...rest] = steps.filter((step) => step.type === type);
    return first === undefined ? [] : [[first, ...rest] as const];
  });
}

function group(list: TypeList, steps: readonly [StepCount, ...StepCount[]], fixed: readonly FixedLimit[], words: ThresholdWords) {
  const [first] = steps;
  return isEdge(first)
    ? {
        kind: "edge" as const,
        family: familyOf(list, first.type),
        now: first.now,
        strips: byType(steps).map((own) => strip(own, fixed, words)),
      }
    : { kind: "limit" as const, strip: strip(steps, fixed, words) };
}

export function themeOf(list: TypeList, layout: TypeLayout, type: string): string | undefined {
  const listed = listedType(list, type);
  if (listed === undefined) {
    return undefined;
  }
  const theme = layout.themes.find(({ bits: [first, last] }) => listed.bit >= first && listed.bit <= last);
  return listed.context ? layout.context.id : theme?.id;
}

type ThemeInput = {
  readonly counts: TypeCounts;
  readonly list: TypeList;
  readonly layout: TypeLayout;
  readonly words: ThresholdWords;
};

function nonEmpty<T>(values: readonly T[]): readonly [T, ...T[]] | undefined {
  const [first, ...rest] = values;
  return first === undefined ? undefined : [first, ...rest];
}

function themeGroups({ counts, list, layout }: ThemeInput, theme: string) {
  return [...groupSteps(list, counts.steps).values()]
    .flatMap((steps) => {
      const found = nonEmpty(steps);
      return found === undefined ? [] : [found];
    })
    .filter(([first]) => themeOf(list, layout, first.type) === theme);
}

export function thresholdsBlock(input: ThemeInput, theme: string): ThresholdsBlock {
  const { counts, list, layout, words } = input;
  const groups = themeGroups(input, theme);
  const shown = groups.filter(printed);
  const fixed = counts.limits.filter((limit) => themeOf(list, layout, limit.type) === theme);
  return {
    kind: "thresholds",
    theme,
    groups: shown.map((steps) => group(list, steps, counts.limits, words)),
    quiet: groups.length - shown.length,
    notMoved: fixed.filter((limit) => limit.status === "not moved").length,
    closing: words.closing[theme]?.text,
  };
}

export function themeIds(layout: TypeLayout): readonly string[] {
  return [layout.context.id, ...layout.themes.map((theme) => theme.id)];
}

export function printedTypes(blocks: readonly ThresholdsBlock[]): ReadonlyMap<string, string> {
  return new Map(
    blocks.flatMap((block) =>
      block.groups
        .flatMap((group) => (group.kind === "edge" ? group.strips : [group.strip]))
        .map((shown) => [shown.type, block.theme] as const),
    ),
  );
}

function cellKeys(shown: LimitStrip): readonly string[] {
  const cells = [shown.tighter, shown.looser].filter((cell) => cell !== undefined);
  return [limitKey(shown), ...cells.map((cell) => stepKey(cell.kind === "counted" ? cell.step : cell.limit))];
}

export function printedKeys(blocks: readonly ThresholdsBlock[]): readonly string[] {
  return blocks.flatMap((block) =>
    block.groups.flatMap((group) => (group.kind === "edge" ? group.strips : [group.strip]).flatMap(cellKeys)),
  );
}

function keyProblems(printed: readonly string[], words: Labels, what: string): readonly string[] {
  const keys = new Set(printed);
  return [
    ...[...keys].filter((key) => words[key] === undefined).map((key) => `the printed ${what} ${key} has no words`),
    ...Object.keys(words).filter((key) => !keys.has(key)).map((key) => `the words for ${what} ${key} are not printed`),
  ];
}

export function labelProblems(blocks: readonly ThresholdsBlock[], labels: Labels): readonly string[] {
  return keyProblems(printedKeys(blocks), labels, "cell");
}

export function noteProblems(blocks: readonly ThresholdsBlock[], words: ThresholdWords): readonly string[] {
  const keys = new Set(printedKeys(blocks));
  const noted = [...Object.keys(words.notes), ...words.unsaid];
  return [
    ...noted.filter((key) => !keys.has(key)).map((key) => `the note for cell ${key} is not printed`),
    ...words.unsaid.filter((key) => words.notes[key] !== undefined).map((key) => `cell ${key} has a note and is unsaid`),
  ];
}

export function headingProblems(blocks: readonly ThresholdsBlock[], headings: Labels): readonly string[] {
  const limits = blocks.flatMap((block) =>
    block.groups.flatMap((group) => (group.kind === "edge" ? group.strips : [group.strip]).map(limitKey)),
  );
  return keyProblems(limits, headings, "limit");
}

function struckCounts(counts: TypeCounts, list: TypeList, layout: TypeLayout, theme: string) {
  const struck = counts.limits.filter((limit) => limit.status === "struck" && themeOf(list, layout, limit.type) === theme);
  return new Map(Object.entries(Object.groupBy(struck, (limit) => limit.type)).map(([type, rows]) => [type, rows?.length]));
}

export function closingProblems(counts: TypeCounts, list: TypeList, layout: TypeLayout, words: ThresholdWords) {
  return themeIds(layout).flatMap((theme) => {
    const found = struckCounts(counts, list, layout, theme);
    const said = new Map(Object.entries(words.closing[theme]?.struck ?? {}));
    const types = [...new Set([...found.keys(), ...said.keys()])];
    return types
      .filter((type) => found.get(type) !== said.get(type))
      .map((type) => `${theme}: the text says ${said.get(type) ?? 0} struck on ${type}, limits.tsv has ${found.get(type) ?? 0}`);
  });
}

export function stripProblems(list: TypeList, counts: TypeCounts): readonly string[] {
  return [...groupSteps(list, counts.steps)].flatMap(([key, steps]) => {
    const fixed = counts.limits.filter((limit) => limitKey(limit) === key && fixedSide(limit) !== undefined);
    const sides = [...steps.map((step) => `${step.type} ${sideOf(step.looser)}`), ...fixed.map((l) => `${l.type} ${fixedSide(l)}`)];
    const edge = steps.some(isEdge);
    return [
      ...duplicates(sides).map((side) => `${key} has two cells for ${side}`),
      ...(edge && (steps.length !== 4 || new Set(steps.map((step) => step.type)).size !== 2)
        ? [`${key} is not two types moved both ways`]
        : []),
    ];
  });
}

function duplicates(values: readonly string[]): readonly string[] {
  return [...new Set(values.filter((value, at) => values.indexOf(value) !== at))];
}

export function sizeOnlyProblems(counts: TypeCounts, words: ThresholdWords): readonly string[] {
  const reasons = new Set(counts.steps.map((step) => step.reason));
  return words.sizeOnly.filter((reason) => !reasons.has(reason)).map((reason) => `no step gives the reason "${reason}"`);
}
