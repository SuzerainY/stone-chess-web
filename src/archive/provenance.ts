export type HashedFile = {
  readonly file: string;
  readonly sha256: string;
};

export type Input = {
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
};

export type Commit = {
  readonly label: string;
  readonly sha: string;
};

export type Output = HashedFile & { readonly date: string };

export const dataLicences = { "CC0-1.0": "CC0 1.0" } as const;
export const codeLicences = { MIT: "MIT" } as const;

export type DataLicence = keyof typeof dataLicences;
export type CodeLicence = keyof typeof codeLicences;

export type EvidenceLicence = { readonly data: DataLicence; readonly code: CodeLicence };

export type Provenance = {
  readonly producedBy: string;
  readonly commits: readonly [Commit, ...Commit[]];
  readonly command: string;
  readonly licence: EvidenceLicence;
  readonly programs: readonly HashedFile[];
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

function commit(value: Json): Commit | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const label = text(value, "label");
  const sha = matching(value, "sha", commitPattern);
  return label === undefined || sha === undefined ? undefined : { label, sha };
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

const isDataLicence = (value: string | undefined): value is DataLicence =>
  value !== undefined && Object.hasOwn(dataLicences, value);

const isCodeLicence = (value: string | undefined): value is CodeLicence =>
  value !== undefined && Object.hasOwn(codeLicences, value);

function licence(value: Json): EvidenceLicence | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const data = text(value, "data");
  const code = text(value, "code");
  return isDataLicence(data) && isCodeLicence(code) ? { data, code } : undefined;
}

function nonEmpty<T>(values: readonly T[] | undefined): readonly [T, ...T[]] | undefined {
  const [first, ...rest] = values ?? [];
  return first === undefined ? undefined : [first, ...rest];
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
  const commits = nonEmpty(every(json["commits"], commit));
  const command = text(json, "command");
  const evidenceLicence = licence(json["licence"]);
  const programs = every(json["programs"], hashedFile);
  const inputs = every(json["inputs"], input);
  const outputs = nonEmpty(every(json["outputs"], output));
  if (
    producedBy === undefined ||
    commits === undefined ||
    command === undefined ||
    evidenceLicence === undefined ||
    programs === undefined ||
    inputs === undefined ||
    outputs === undefined
  ) {
    return undefined;
  }
  return { producedBy, commits, command, licence: evidenceLicence, programs, inputs, outputs };
}
