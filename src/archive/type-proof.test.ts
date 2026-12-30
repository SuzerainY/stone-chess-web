import { describe, expect, test } from "vitest";

import { toolAnswers, toolProofLines } from "./testdata/position-types/fixtures";
import { numberText, proofText, squaresText } from "./type-proof";

describe("proofText", () => {
  test.each(toolAnswers.map((answer) => [answer.fen, answer] as const))(
    "writes the proofs of %s word for word as the released program prints them",
    (fen, answer) => {
      expect(answer.types.map((entry) => `  ${entry.name}: ${proofText(entry.proof)}`)).toEqual(toolProofLines.get(fen));
    },
  );

  test("covers every one of the 41 types", () => {
    expect(new Set(toolAnswers.flatMap((answer) => answer.types.map((entry) => entry.name))).size).toBe(41);
  });
});

describe("numberText", () => {
  test.each([
    [{ what: "phase", value: 20, min: 17, max: 24 }, "phase 20 (17 to 24)"],
    [{ what: "queens", value: 0, min: 0, max: 0 }, "queens 0 (exactly 0)"],
    [{ what: "men", value: 9, min: 8 }, "men 9 (at least 8)"],
    [{ what: "moves", value: 6, max: 12 }, "moves 6 (at most 12)"],
  ])("states %o against its limits", (number, text) => {
    expect(numberText(number)).toBe(text);
  });
});

describe("squaresText", () => {
  test("names whole files by file", () => {
    const squares = ["d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8"] as const;
    expect(squaresText({ role: "no pawn on", squares })).toBe("no pawn on d-file");
  });

  test("names squares one by one when a file is only partly listed", () => {
    expect(squaresText({ role: "square checked", squares: ["d1", "d2"] })).toBe("square checked d1 d2");
  });
});
