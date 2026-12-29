import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { parseProvenance } from "./provenance";

const fixture = readFileSync(join(__dirname, "testdata", "evidence", "gain", "provenance.json"), "utf8");
const json = JSON.parse(fixture) as Record<string, unknown>;
const reparsed = (changes: Record<string, unknown>) => parseProvenance(JSON.stringify({ ...json, ...changes }));

describe("parseProvenance", () => {
  test("reads the licences, programs, inputs and outputs with their hashes and date", () => {
    const provenance = parseProvenance(fixture);
    expect(provenance?.licence).toEqual({ data: "CC0-1.0", code: "MIT" });
    expect(provenance?.programs.map((program) => program.file)).toEqual(["gain.go.txt"]);
    expect(provenance?.inputs).toEqual([{ name: "positions.bin", bytes: 32000, sha256: "a".repeat(64) }]);
    expect(provenance?.outputs.map((output) => [output.file, output.date])).toEqual([["gain.txt", "2026-12-28"]]);
  });

  test("accepts a set whose code is identified only by its commits", () => {
    expect(reparsed({ programs: [] })?.programs).toEqual([]);
  });

  test.each([
    ["text that is not JSON", "{"],
    ["a list", "[]"],
  ])("rejects %s", (_, source) => {
    expect(parseProvenance(source)).toBeUndefined();
  });

  test.each([
    ["a short commit", { commits: [{ label: "engine", sha: "abc123" }] }],
    ["an unlabelled commit", { commits: [{ label: "", sha: "0".repeat(40) }] }],
    ["no commits", { commits: [] }],
    ["no command", { command: "" }],
    ["a program hash in capitals", { programs: [{ file: "gain.go.txt", sha256: "A".repeat(64) }] }],
    ["no programs list", { programs: undefined }],
    ["no licence", { licence: undefined }],
    ["a data licence not agreed", { licence: { data: "CC-BY-4.0", code: "MIT" } }],
    ["a code licence not agreed", { licence: { data: "CC0-1.0", code: "GPL-3.0" } }],
    ["an inherited key as a licence", { licence: { data: "toString", code: "MIT" } }],
    ["an input without a size", { inputs: [{ name: "positions.bin", sha256: "a".repeat(64) }] }],
    ["an input of zero bytes", { inputs: [{ name: "positions.bin", bytes: 0, sha256: "a".repeat(64) }] }],
    ["no outputs", { outputs: [] }],
    ["an output without a date", { outputs: [{ file: "gain.txt", sha256: "b".repeat(64) }] }],
  ])("rejects a provenance with %s", (_, changes) => {
    expect(reparsed(changes)).toBeUndefined();
  });
});
