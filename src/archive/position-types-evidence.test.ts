import { describe, expect, test } from "vitest";

import { positionTypes2 } from "@/content/papers/position-types-list";

import { provenanceProblems } from "./checks";
import { evidenceReader, evidenceRoot } from "./evidence";
import { editionSlug } from "./paper";
import { toolAnswers } from "./testdata/position-types/fixtures";
import { listedType } from "./type-list";

const read = evidenceReader(evidenceRoot(editionSlug({ series: "position-types", version: positionTypes2.list })));
const answers = read({ set: "answers", file: "answers.tsv" })?.toString("utf8") ?? "";
const lines = answers.split("\n");
const header = lines.filter((line) => line.startsWith("#"));
const rows = lines.filter((line) => line !== "" && !line.startsWith("#")).slice(1);
const typesOf = new Map(rows.map((row) => row.split("\t") as [string, string]));

describe("the position types 2.0.0 evidence", () => {
  test("holds answers.tsv as the release's exact bytes, with a complete provenance", () => {
    expect(provenanceProblems("answers", read)).toEqual([]);
  });

  test("is the answers of the list's version and fingerprint", () => {
    expect(header[0]).toBe(`# position types ${positionTypes2.list} ${positionTypes2.fingerprint}`);
    expect(lines[header.length]).toBe("fen\ttypes");
  });

  test("answers all 8,296 positions of the corpus, each with known types in the list's order", () => {
    expect(rows).toHaveLength(8296);
    const misordered = rows.filter((row) => {
      const bits = (row.split("\t")[1] ?? "").split(" ").filter(Boolean).map((name) => listedType(positionTypes2, name)?.bit);
      return bits.some((bit, at) => bit === undefined || (at > 0 && (bits[at - 1] ?? Infinity) >= bit));
    });
    expect(misordered).toEqual([]);
  });

  test("agrees with the program's proofs on every fixture position it holds", () => {
    const shared = toolAnswers.filter((answer) => typesOf.has(answer.fen));
    expect(shared.length).toBeGreaterThan(0);
    for (const answer of shared) {
      expect(typesOf.get(answer.fen)).toBe(answer.types.map((entry) => entry.name).join(" "));
    }
  });
});
