export type CountRun = {
  readonly list: string;
  readonly fingerprint: string;
  readonly games: string;
  readonly selection: string;
  readonly commit: string;
  readonly program: string;
  readonly positions: number;
};

export type TypeCount = {
  readonly bit: number;
  readonly type: string;
  readonly context: boolean;
  readonly positions: number;
  readonly total: number;
  readonly share: number;
};

export type StepCount = {
  readonly step: number;
  readonly type: string;
  readonly clause: string;
  readonly now: string;
  readonly to: string;
  readonly looser: boolean;
  readonly sameType: boolean;
  readonly published: number;
  readonly stepped: number;
  readonly total: number;
  readonly publishedShare: number;
  readonly steppedShare: number;
  readonly reason: string;
};

export type PairCount = {
  readonly a: string;
  readonly b: string;
  readonly withA: number;
  readonly withB: number;
  readonly withBoth: number;
  readonly total: number;
  readonly overlap: number;
  readonly lift: number;
  readonly oneFamily: boolean;
};

export type Direction = "looser" | "tighter" | "none";

export type LimitStatus = "struck" | "not moved";

export type FixedLimit = {
  readonly type: string;
  readonly clause: string;
  readonly now: string;
  readonly to: string;
  readonly direction: Direction;
  readonly status: LimitStatus;
  readonly reason: string;
};

export type TypeCounts = {
  readonly run: CountRun;
  readonly types: readonly TypeCount[];
  readonly steps: readonly StepCount[];
  readonly pairs: readonly PairCount[];
  readonly limits: readonly FixedLimit[];
};

export type CountFiles = {
  readonly run: string;
  readonly types: string;
  readonly steps: string;
  readonly pairs: string;
  readonly limits: string;
};

type Parse<T> = (cell: string) => T | undefined;

type Columns<T> = { readonly [K in keyof T]-?: readonly [header: string, parse: Parse<T[K]>] };

const integerPattern = /^(0|[1-9][0-9]*)$/;
const decimalPattern = /^-?[0-9]+\.[0-9]+$/;
const goSpecials: Readonly<Record<string, number>> = { NaN: Number.NaN, "+Inf": Infinity, "-Inf": -Infinity };

const integer: Parse<number> = (cell) => (integerPattern.test(cell) ? Number(cell) : undefined);

const decimal: Parse<number> = (cell) => (decimalPattern.test(cell) ? Number(cell) : goSpecials[cell]);

const truth: Parse<boolean> = (cell) => ({ true: true, false: false })[cell];

const words: Parse<string> = (cell) => (cell.trim() === cell && cell !== "" ? cell : undefined);

const oneOf =
  <T extends string>(values: readonly T[]): Parse<T> =>
  (cell) =>
    values.find((value) => value === cell);

const directions: readonly Direction[] = ["looser", "tighter", "none"];
const statuses: readonly LimitStatus[] = ["struck", "not moved"];

const typeColumns: Columns<TypeCount> = {
  bit: ["bit", integer],
  type: ["type", words],
  context: ["context", truth],
  positions: ["positions", integer],
  total: ["total", integer],
  share: ["share", decimal],
};

const stepColumns: Columns<StepCount> = {
  step: ["step", integer],
  type: ["type", words],
  clause: ["clause", words],
  now: ["now", words],
  to: ["to", words],
  looser: ["looser", truth],
  sameType: ["same type", truth],
  published: ["published", integer],
  stepped: ["stepped", integer],
  total: ["total", integer],
  publishedShare: ["published share", decimal],
  steppedShare: ["stepped share", decimal],
  reason: ["reason", words],
};

const pairColumns: Columns<PairCount> = {
  a: ["a", words],
  b: ["b", words],
  withA: ["with a", integer],
  withB: ["with b", integer],
  withBoth: ["with both", integer],
  total: ["total", integer],
  overlap: ["overlap", decimal],
  lift: ["lift", decimal],
  oneFamily: ["one family", truth],
};

const limitColumns: Columns<FixedLimit> = {
  type: ["type", words],
  clause: ["clause", words],
  now: ["now", words],
  to: ["to", words],
  direction: ["direction", oneOf(directions)],
  status: ["status", oneOf(statuses)],
  reason: ["reason", words],
};

const runColumns: Columns<CountRun> = {
  list: ["list", words],
  fingerprint: ["fingerprint", words],
  games: ["games", words],
  selection: ["selection", words],
  commit: ["commit", words],
  program: ["program", words],
  positions: ["positions", integer],
};

function lines(source: string): readonly string[] | undefined {
  const all = source.split("\n");
  return all.at(-1) === "" ? all.slice(0, -1) : undefined;
}

function record<T>(columns: Columns<T>, cells: readonly string[]): T | undefined {
  const entries = Object.entries<readonly [string, Parse<unknown>]>(columns);
  const values = entries.map(([key, [, parse]], at) => [key, parse(cells[at] ?? "")] as const);
  return cells.length === entries.length && values.every(([, value]) => value !== undefined)
    ? (Object.fromEntries(values) as T)
    : undefined;
}

function every<T>(values: readonly (T | undefined)[]): readonly T[] | undefined {
  return values.every((value) => value !== undefined) ? (values as readonly T[]) : undefined;
}

export function parseTable<T>(source: string, columns: Columns<T>): readonly T[] | undefined {
  const [header, ...rows] = lines(source) ?? [];
  const expected = Object.values<readonly [string, unknown]>(columns).map(([name]) => name);
  return header === expected.join("\t") ? every(rows.map((row) => record(columns, row.split("\t")))) : undefined;
}

export function parseRun(source: string): CountRun | undefined {
  const rows = lines(source) ?? [];
  const names = Object.values<readonly [string, unknown]>(runColumns).map(([name]) => name);
  const cells = rows.map((row, at) => (row.startsWith(`${names[at]} `) ? row.slice(`${names[at]} `.length) : ""));
  return rows.length === names.length ? record(runColumns, cells) : undefined;
}

export function parseTypeCounts(files: CountFiles): TypeCounts | undefined {
  const parsed = {
    run: parseRun(files.run),
    types: parseTable(files.types, typeColumns),
    steps: parseTable(files.steps, stepColumns),
    pairs: parseTable(files.pairs, pairColumns),
    limits: parseTable(files.limits, limitColumns),
  };
  const { run, types, steps, pairs, limits } = parsed;
  return run === undefined || types === undefined || steps === undefined || pairs === undefined || limits === undefined
    ? undefined
    : { run, types, steps, pairs, limits };
}

type Listed = { readonly types: readonly { readonly bit: number; readonly name: string; readonly context: boolean }[] };

function typeProblems(counts: TypeCounts, list: Listed): readonly string[] {
  const listed = list.types.map((type) => `${type.bit} ${type.name} ${type.context}`).join(", ");
  const counted = counts.types.map((type) => `${type.bit} ${type.type} ${type.context}`).join(", ");
  return listed === counted ? [] : ["types.tsv does not hold the list's types, bits and context flags in order"];
}

function totalProblems(counts: TypeCounts): readonly string[] {
  const rows = [...counts.types, ...counts.steps, ...counts.pairs];
  return rows.some((row) => row.total !== counts.run.positions) ? ["a row's total is not the run's positions"] : [];
}

function publishedProblems(counts: TypeCounts): readonly string[] {
  const positions = new Map(counts.types.map((type) => [type.type, type.positions]));
  return [
    ...counts.steps
      .filter((step) => positions.get(step.type) !== step.published)
      .map((step) => `step ${step.step} gives ${step.type} a published count types.tsv does not`),
    ...counts.pairs
      .filter((pair) => positions.get(pair.a) !== pair.withA || positions.get(pair.b) !== pair.withB)
      .map((pair) => `the pair ${pair.a} and ${pair.b} gives counts types.tsv does not`),
    ...counts.pairs
      .filter((pair) => pair.withBoth > Math.min(pair.withA, pair.withB))
      .map((pair) => `the pair ${pair.a} and ${pair.b} has more positions with both than with the rarer`),
  ];
}

function pairCoverage(counts: TypeCounts): readonly string[] {
  const names = counts.types.map((type) => type.type);
  const expected = names.flatMap((a, at) => names.slice(at + 1).map((b) => `${a} ${b}`));
  return counts.pairs.map((pair) => `${pair.a} ${pair.b}`).join(", ") === expected.join(", ")
    ? []
    : ["pairs.tsv does not hold every pair of types once, in bit order"];
}

function namedProblems(counts: TypeCounts): readonly string[] {
  const names = new Set(counts.types.map((type) => type.type));
  return [...counts.steps, ...counts.limits]
    .filter((row) => !names.has(row.type))
    .map((row) => `${row.type} is not a counted type`);
}

export function countProblems(counts: TypeCounts, list: Listed): readonly string[] {
  return [
    ...typeProblems(counts, list),
    ...totalProblems(counts),
    ...publishedProblems(counts),
    ...pairCoverage(counts),
    ...namedProblems(counts),
  ];
}

const percent = 100;
const shareDigits = 3;
const ratioDigits = 2;

export const grouped = (count: number) => count.toLocaleString("en-US");

export const percentOf = (count: number, total: number) => `${((count / total) * percent).toPrecision(shareDigits)}%`;

export const figure = (value: number) => value.toPrecision(ratioDigits);

export const times = (ratio: number) => `×${figure(ratio)}`;
