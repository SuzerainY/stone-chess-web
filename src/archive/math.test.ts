import { describe, expect, test } from "vitest";

import { fn, frac, mathText, mi, mn, mo, row, sub, sup } from "./math";

describe("mathText", () => {
  test.each([
    ["a function of a fraction", fn("σ", frac(mi("s"), mn("145"))), "σ(s / 145)"],
    ["an equation with a subscript", row(sub(mi("E"), mi("k")), mo("="), mn("1")), "E_k = 1"],
    ["a squared difference", sup(row(mo("("), mi("p"), mo("−"), mi("r"), mo(")")), mn("2")), "(p − r)^2"],
    ["a fraction of sums", frac(row(mi("a"), mo("+"), mi("b")), mn("2")), "(a + b) / 2"],
  ])("writes %s as plain text", (_, node, text) => {
    expect(mathText(node)).toBe(text);
  });
});
