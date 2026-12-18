import { describe, expect, test } from "vitest";

import { moveRows } from "./move-rows";

describe("moveRows", () => {
  test("pairs White's and Black's moves under one number", () => {
    expect(moveRows(1, "white", ["e4", "e5", "Nf3"])).toEqual([
      { number: 1, white: "e4", black: "e5" },
      { number: 2, white: "Nf3", black: undefined },
    ]);
  });

  test("leaves White's half of the first row empty when Black moves first", () => {
    expect(moveRows(40, "black", ["Kd7", "e4"])).toEqual([
      { number: 40, white: undefined, black: "Kd7" },
      { number: 41, white: "e4", black: undefined },
    ]);
  });

  test("has no rows before the first move", () => {
    expect(moveRows(1, "white", [])).toEqual([]);
  });
});
