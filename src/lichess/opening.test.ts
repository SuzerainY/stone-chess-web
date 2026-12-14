import { describe, expect, test } from "vitest";

import { decodeOpening, shownOpening } from "./opening";

const french = { name: "French Defense: Knight Variation", ply: 3 };

describe("decodeOpening", () => {
  test("reads the name and the ply at which Lichess identified it", () => {
    expect(decodeOpening({ opening: { eco: "C00", ...french } })).toEqual(french);
  });

  test.each([
    ["a game without an opening", {}],
    ["an opening without a name", { opening: { eco: "C00", ply: 3 } }],
    ["an opening without a ply", { opening: { eco: "C00", name: french.name } }],
  ])("leaves the opening out of %s", (_, game) => {
    expect(decodeOpening(game)).toBeUndefined();
  });
});

describe("shownOpening", () => {
  test("names the opening once the board shows the ply that identifies it", () => {
    expect(shownOpening(french, 3)).toBe(french.name);
    expect(shownOpening(french, 40)).toBe(french.name);
  });

  test("hides an opening identified at a ply the delayed board has not reached", () => {
    expect(shownOpening(french, 2)).toBeUndefined();
  });

  test("shows nothing when the opening is unknown", () => {
    expect(shownOpening(undefined, 40)).toBeUndefined();
  });
});
