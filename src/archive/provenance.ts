export type HashedFile = {
  readonly file: string;
  readonly sha256: string;
};

export type Input = {
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
};

export type Output = HashedFile & { readonly date: string };

export type Provenance = {
  readonly producedBy: string;
  readonly engineCommit: string;
  readonly command: string;
  readonly program: HashedFile;
  readonly inputs: readonly Input[];
  readonly outputs: readonly [Output, ...Output[]];
};

const sha256Pattern = /^[0-9a-f]{64}$/;
const commitPattern = /^[0-9a-f]{40}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

type Json = unknown;

function isRecord(value: Json): value is Readonly<Record<string, Json>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(record: Readonly<Record<string, Json>>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" && value !== "" ? value : undefined;
}

function matching(record: Readonly<Record<string, Json>>, key: string, pattern: RegExp): string | undefined {
  const value = text(record, key);
  return value !== undefined && pattern.test(value) ? value : undefined;
}

function hashedFile(value: Json): HashedFile | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const file = text(value, "file");
  const sha256 = matching(value, "sha256", sha256Pattern);
  return file === undefined || sha256 === undefined ? undefined : { file, sha256 };
}

function output(value: Json): Output | undefined {
  const hashed = hashedFile(value);
  const date = isRecord(value) ? matching(value, "date", datePattern) : undefined;
  return hashed === undefined || date === undefined ? undefined : { ...hashed, date };
}

function input(value: Json): Input | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const name = text(value, "name");
  const sha256 = matching(value, "sha256", sha256Pattern);
  const bytes = value["bytes"];
  const sized = typeof bytes === "number" && Number.isSafeInteger(bytes) && bytes > 0;
  return name === undefined || sha256 === undefined || !sized ? undefined : { name, bytes, sha256 };
}

function every<T>(values: Json, read: (value: Json) => T | undefined): T[] | undefined {
  if (!Array.isArray(values)) {
    return undefined;
  }
  const parsed = values.map(read);
  return parsed.every((value) => value !== undefined) ? (parsed as T[]) : undefined;
}

export function parseProvenance(source: string): Provenance | undefined {
  let json: Json;
  try {
    json = JSON.parse(source);
  } catch {
    return undefined;
  }
  if (!isRecord(json)) {
    return undefined;
  }
  const producedBy = text(json, "producedBy");
  const engineCommit = matching(json, "engineCommit", commitPattern);
  const command = text(json, "command");
  const program = hashedFile(json["program"]);
  const inputs = every(json["inputs"], input);
  const [first, ...rest] = every(json["outputs"], output) ?? [];
  if (
    producedBy === undefined ||
    engineCommit === undefined ||
    command === undefined ||
    program === undefined ||
    inputs === undefined ||
    first === undefined
  ) {
    return undefined;
  }
  return { producedBy, engineCommit, command, program, inputs, outputs: [first, ...rest] };
}
