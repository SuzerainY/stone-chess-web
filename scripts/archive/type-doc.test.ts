import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { fixtureText } from "@/archive/testdata/position-types/fixtures";
import { isJudgmentType } from "@/archive/type-list";
import { positionTypes2 } from "@/content/papers/position-types-list";

import { docTypes, listFile, listFileText, release2, syncedList, type ToolList } from "./type-doc";

const doc = fixtureText("position-types.md");
const tool = JSON.parse(fixtureText("list.json")) as ToolList;

function synced(changedTool: ToolList, changedDoc: string) {
  return syncedList(changedTool, changedDoc, release2);
}

describe("syncedList", () => {
  test("rebuilds the committed list word for word from the released program and document", () => {
    const result = synced(tool, doc);
    expect(result.kind).toBe("ok");
    expect(result.kind === "ok" && listFileText(result.list)).toBe(readFileSync(listFile(release2.list), "utf8"));
  });

  test("gives the committed list the release's version, fingerprint, tag and commit", () => {
    expect(positionTypes2).toMatchObject(release2);
    expect(positionTypes2.types).toHaveLength(41);
    expect(positionTypes2.types.map((type) => type.bit)).toEqual([...Array(41).keys()]);
  });

  test("finds the seven judgment types and the eleven context types", () => {
    expect(positionTypes2.types.filter(isJudgmentType).map((type) => type.name)).toEqual([
      "locked-center",
      "open-center",
      "backward-pawn",
      "space-edge",
      "thin-shield",
      "king-in-center",
      "outpost",
    ]);
    expect(positionTypes2.types.filter((type) => type.context)).toHaveLength(11);
  });

  test("keeps a rule's nested items apart from its opening words", () => {
    const thin = positionTypes2.types.find((type) => type.name === "thin-shield");
    expect(thin?.rule.text).toBe("For either side:");
    expect(thin?.rule.items).toHaveLength(4);
  });

  test("refuses another fingerprint", () => {
    expect(synced({ ...tool, fingerprint: "0".repeat(64) }, doc)).toEqual({
      kind: "error",
      problems: [`the program's fingerprint is ${"0".repeat(64)}`],
    });
  });

  test("refuses another list version", () => {
    expect(synced({ ...tool, list: "2.0.1" }, doc).kind).toBe("error");
  });

  test("refuses a document whose types differ from the program's", () => {
    expect(synced(tool, doc.replace("### 24. doubled-isolated", "### 24. doubled-pawns"))).toEqual({
      kind: "error",
      problems: ["the program and the document name different types or bits"],
    });
  });

  test("refuses a program with a family it does not know", () => {
    const types = tool.types.map((type) => (type.bit === 0 ? { ...type, family: "pawns" } : type));
    expect(synced({ ...tool, types }, doc)).toEqual({ kind: "error", problems: ["phase-pawn-ending has an unknown family"] });
  });
});

describe("docTypes", () => {
  test("refuses a type with no Rule line", () => {
    const broken = doc.replace("- **Rule:** Phase 0.\n", "");
    expect(docTypes(broken).problems).toEqual(["### 0. phase-pawn-ending: needs a Rule, a Family and a Checked line"]);
  });

  test("refuses a line it cannot place", () => {
    const broken = doc.replace("- **Rule:** Phase 0.\n", "- **Rule:** Phase 0.\nA stray line.\n");
    expect(docTypes(broken).problems).toEqual(['### 0. phase-pawn-ending: unexpected line "A stray line."']);
  });

  test("refuses a document with no types", () => {
    expect(docTypes("# Position types\n").problems).toEqual(["no ## Types section with ### types"]);
  });
});
