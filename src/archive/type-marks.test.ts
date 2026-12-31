import { describe, expect, test } from "vitest";

import { fixtureProof, toolAnswers } from "./testdata/position-types/fixtures";
import { proofKey, proofMarks, roleMark } from "./type-marks";

const plainNames = { roleName: (role: string) => role, arrow: "a check" };

const allTypes = toolAnswers.flatMap((answer) => answer.types);

function shapesOn(type: string, square: string) {
  return proofMarks(type, fixtureProof(type).proof)
    .marks.filter((mark) => mark.square === square)
    .map((mark) => mark.shape);
}

describe("proofMarks", () => {
  test.each(allTypes.map((entry) => [entry.name, entry] as const))("knows every role in %s's real proof", (_, entry) => {
    expect(proofMarks(entry.name, entry.proof).unknownRoles).toEqual([]);
  });

  test("marks a thin-shield square both open and attacked at once", () => {
    expect(shapesOn("thin-shield", "g3")).toEqual(["hatch", "dot"]);
  });

  test("gives the one shield pawn its own mark, apart from the king, open squares and attacks", () => {
    expect(shapesOn("thin-shield", "e2")).toEqual(["corner"]);
    expect(shapesOn("thin-shield", "f2")).toEqual(["outline"]);
    const marks = proofMarks("thin-shield", fixtureProof("thin-shield").proof);
    expect(proofKey(marks, plainNames).find((entry) => entry.mark === "corner")?.label).toBe("shield pawn");
  });

  test("rings the pieces that attack next to the king", () => {
    expect(shapesOn("thin-shield", "f5")).toEqual(["outline"]);
    expect(shapesOn("thin-shield", "h3")).toEqual(["outline"]);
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
    expect(proofMarks("few-moves", fixtureProof("few-moves").proof)).toEqual({ marks: [], arrows: [], unknownRoles: [] });
  });

  test("reports a role it has no mark for", () => {
    const proof = [{ squares: [{ role: "mystery square", squares: ["a1" as const] }] }];
    expect(proofMarks("outpost", proof).unknownRoles).toEqual(["mystery square"]);
  });
});

describe("roleMark", () => {
  test.each([
    ["imb-exchange", "white rook", "outline"],
    ["imb-exchange", "black bishop", "outline"],
    ["opposite-majorities", "black pawn on files e-h", "outline"],
    ["outpost", "pawn", "corner"],
    ["outpost", "knight", "outline"],
    ["backward-pawn", "pawn", "outline"],
    ["backward-pawn", "attacker", "corner"],
    ["king-in-center", "the other side's queen", "corner"],
    ["thin-shield", "the other side's queen", "outline"],
  ])("marks %s's %s with the %s shape", (type, role, shape) => {
    expect(roleMark(type, role)).toBe(shape);
  });
});

describe("proofKey", () => {
  test("labels each shape once, in shape order, with the reader's names for its roles", () => {
    const marks = proofMarks("thin-shield", fixtureProof("thin-shield").proof);
    const key = proofKey(marks, { roleName: (role) => `<${role}>`, arrow: "a check" });
    expect(key.map((entry) => entry.mark)).toEqual(["outline", "corner", "hatch", "dot"]);
    expect(key.every((entry) => entry.label.startsWith("<"))).toBe(true);
  });

  test("labels the arrows only when the proof has moves", () => {
    const checks = proofMarks("safe-checks", fixtureProof("safe-checks").proof);
    expect(proofKey(checks, plainNames).at(-1)).toEqual({ mark: "arrow", label: "a check" });
    const shield = proofMarks("thin-shield", fixtureProof("thin-shield").proof);
    expect(proofKey(shield, plainNames).some((entry) => entry.mark === "arrow")).toBe(false);
  });

  test("joins the names of two roles that share a shape", () => {
    const proof = [{ squares: [{ role: "pawn beside it", squares: ["c3" as const] }, { role: "attacker", squares: ["e5" as const] }] }];
    expect(proofKey(proofMarks("backward-pawn", proof), plainNames)).toEqual([{ mark: "corner", label: "pawn beside it, attacker" }]);
  });
});
