import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { parseProvenance } from "./provenance";

const fixture = readFileSync(join(__dirname, "testdata", "evidence", "gain", "provenance.json"), "utf8");
const json = JSON.parse(fixture) as Record<string, unknown>;
const reparsed = (changes: Record<string, unknown>) => parseProvenance(JSON.stringify({ ...json, ...changes }));

describe("parseProvenance", () => {
  test("reads the program, inputs and outputs with their hashes and date", () => {
    const provenance = parseProvenance(fixture);
    expect(provenance?.program.file).toBe("gain.go.txt");
    expect(provenance?.inputs).toEqual([{ name: "positions.bin", bytes: 32000, sha256: "a".repeat(64) }]);
    expect(provenance?.outputs.map((output) => [output.file, output.date])).toEqual([["gain.txt", "2026-12-28"]]);
  });

  test.each([
    ["text that is not JSON", "{"],
    ["a list", "[]"],
  ])("rejects %s", (_, source) => {
    expect(parseProvenance(source)).toBeUndefined();
  });

  test.each([
    ["a short engine commit", { engineCommit: "abc123" }],
    ["no command", { command: "" }],
    ["a program hash in capitals", { program: { file: "gain.go.txt", sha256: "A".repeat(64) } }],
    ["an input without a size", { inputs: [{ name: "positions.bin", sha256: "a".repeat(64) }] }],
    ["an input of zero bytes", { inputs: [{ name: "positions.bin", bytes: 0, sha256: "a".repeat(64) }] }],
    ["no outputs", { outputs: [] }],
    ["an output without a date", { outputs: [{ file: "gain.txt", sha256: "b".repeat(64) }] }],
  ])("rejects a provenance with %s", (_, changes) => {
    expect(reparsed(changes)).toBeUndefined();
  });
});
