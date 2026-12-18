import { describe, expect, test } from "vitest";

import { sideView, whiteView, type Score } from "./score";

const cp = (value: number): Score => ({ kind: "cp", cp: value });
const mate = (moves: number): Score => ({ kind: "mate", moves });

describe("whiteView", () => {
  test.each([
    [cp(35), "white", cp(35)],
    [cp(35), "black", cp(-35)],
    [cp(-120), "black", cp(120)],
    [mate(3), "white", mate(3)],
    [mate(3), "black", mate(-3)],
    [mate(-2), "black", mate(2)],
  ] as const)("turns %o for %s to move into White's view as %o", (score, turn, white) => {
    expect(whiteView(score, turn)).toEqual(white);
  });

  test("keeps a level score at plus zero, never minus zero, with Black to move", () => {
    expect(whiteView(cp(0), "black")).toEqual(cp(0));
  });
});

describe("sideView", () => {
  test("gives back the side's own score from White's view, for both sides", () => {
    for (const score of [cp(80), cp(-15), mate(4), mate(-1)]) {
      expect(sideView(whiteView(score, "white"), "white")).toEqual(score);
      expect(sideView(whiteView(score, "black"), "black")).toEqual(score);
    }
  });
});
