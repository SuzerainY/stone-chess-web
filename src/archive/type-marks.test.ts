import { describe, expect, test } from "vitest";

import { fixtureProof, toolAnswers } from "./testdata/position-types/fixtures";
import { markRoles, proofMarks, roleMark } from "./type-marks";

const allTypes = toolAnswers.flatMap((answer) => answer.types);

function kindsOn(type: string, square: string) {
  return proofMarks(type, fixtureProof(type).proof)
    .squares.filter((mark) => mark.square === square)
    .map((mark) => mark.kind);
}

describe("proofMarks", () => {
  test.each(allTypes.map((entry) => [entry.name, entry] as const))("knows every role in %s's real proof", (_, entry) => {
    expect(proofMarks(entry.name, entry.proof).unknownRoles).toEqual([]);
  });

  test("marks a thin-shield square both open and attacked at once", () => {
    expect(kindsOn("thin-shield", "g3")).toEqual(["area", "attacked"]);
  });

  test("gives the one shield pawn its own mark, apart from the king, open squares and attacks", () => {
    expect(kindsOn("thin-shield", "e2")).toEqual(["support"]);
    expect(kindsOn("thin-shield", "f2")).toEqual(["piece"]);
    const marks = proofMarks("thin-shield", fixtureProof("thin-shield").proof);
    expect(markRoles(marks, "support")).toEqual(["shield pawn"]);
  });

  test("rings the pieces that attack next to the king", () => {
    expect(kindsOn("thin-shield", "f5")).toEqual(["piece"]);
    expect(kindsOn("thin-shield", "h3")).toEqual(["piece"]);
  });

  test("draws each safe check as an arrow", () => {
    expect(proofMarks("safe-checks", fixtureProof("safe-checks").proof).arrows).toEqual([
      { from: "e2", to: "e3" },
      { from: "d5", to: "d3" },
      { from: "d5", to: "a5" },
      { from: "d5", to: "c5" },
    ]);
  });

  test("leaves a count's proof without marks", () => {
    expect(proofMarks("few-moves", fixtureProof("few-moves").proof)).toEqual({ squares: [], arrows: [], unknownRoles: [] });
  });

  test("reports a role it has no mark for", () => {
    const proof = [{ squares: [{ role: "mystery square", squares: ["a1" as const] }] }];
    expect(proofMarks("outpost", proof).unknownRoles).toEqual(["mystery square"]);
  });
});

describe("roleMark", () => {
  test.each([
    ["imb-exchange", "white rook", "piece"],
    ["imb-exchange", "black bishop", "piece"],
    ["opposite-majorities", "black pawn on files e-h", "piece"],
    ["outpost", "pawn", "support"],
    ["outpost", "knight", "piece"],
    ["backward-pawn", "pawn", "piece"],
    ["backward-pawn", "attacker", "support"],
    ["king-in-center", "the other side's queen", "support"],
    ["thin-shield", "the other side's queen", "piece"],
  ])("marks %s's %s as %s", (type, role, kind) => {
    expect(roleMark(type, role)).toBe(kind);
  });
});
