import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { parseVariety, type VarietyLine } from "./variety";

const varietyText = readFileSync(fileURLToPath(new URL("./data/variety.txt", import.meta.url)), "utf8");

function varietyLines(): readonly VarietyLine[] {
  const parsed = parseVariety(varietyText);
  if (parsed.kind !== "ok") {
    throw new Error(`variety.txt line ${parsed.line}: ${parsed.problem}`);
  }
  return parsed.lines;
}

describe("parseVariety", () => {
  test("reads the committed lines: 10 full and 24 club, each with Murphy's note, four of them traps", () => {
    const lines = varietyLines();
    expect(lines.filter((line) => line.group === "full")).toHaveLength(10);
    expect(lines.filter((line) => line.group === "club")).toHaveLength(24);
    expect(lines.filter((line) => line.note.startsWith("TRAP")).map((line) => line.note.split(":")[0])).toEqual([
      "TRAP Scholar",
      "TRAP Damiano",
      "TRAP Englund",
      "TRAP Fried Liver setup",
    ]);
    expect(lines.every((line) => line.note.length > 0)).toBe(true);
  });

  test.each([
    ["# a note\nmiddle startpos\n", 2, "group"],
    ["full startpos\n", 1, "note"],
    ["# a note\nfull startpos moves e2e4 e7e5\n", 2, "notOpening"],
    ["# a note\nclub startpos moves e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6\n", 2, "notOpening"],
    ["# a note\nclub startpos moves e2e5\n", 2, "move"],
  ])("refuses %j at line %i: %s", (text, line, problem) => {
    expect(parseVariety(text)).toEqual({ kind: "error", line, problem });
  });

  test("gives each line the note just above it, and no note to a line after it", () => {
    expect(parseVariety("# first\nclub startpos\nclub startpos moves e2e4\n")).toEqual({
      kind: "error",
      line: 3,
      problem: "note",
    });
  });
});
