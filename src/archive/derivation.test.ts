import { describe, expect, test } from "vitest";

import { cellText, derive, follows, formula } from "./derivation";
import type { Derivation } from "./paper";

const difference: Derivation = { kind: "difference", of: [0.077545, 0.0018714], label: "20k error" };
const cut: Derivation = { kind: "relative-cut", of: [0.421153, 0.416096], label: "Cut" };

describe("derivations", () => {
  test("subtract the second operand from the first", () => {
    expect(derive(difference)).toBeCloseTo(0.0756736, 9);
  });

  test("give a relative cut in percent", () => {
    expect(derive(cut)).toBeCloseTo(1.200751, 6);
  });

  test("write their formula from the operands as given", () => {
    expect(formula(difference)).toBe("0.077545 − 0.0018714");
    expect(formula(cut)).toBe("1 − 0.416096 / 0.421153");
  });

  test.each([
    ["0.075674", difference, true],
    ["0.075673", difference, false],
    ["1.20%", cut, true],
    ["1.2%", cut, true],
    ["1.21%", cut, false],
    ["n/a", cut, false],
  ] as const)("accept %s for its derivation only at the shown precision", (value, derivation, expected) => {
    expect(follows({ value, derivation })).toBe(expected);
  });

  test("show a derived cell by its value", () => {
    expect(cellText({ value: "1.20%", derivation: cut })).toBe("1.20%");
    expect(cellText("plain")).toBe("plain");
  });
});
