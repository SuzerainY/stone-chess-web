import { describe, expect, test } from "vitest";

import { resignConfirmArmed, resignConfirmDelayMs } from "./resign-confirm";

describe("resignConfirmArmed", () => {
  test("waits half a second, so a double-tap on Resign cannot resign", () => {
    expect(resignConfirmDelayMs).toBe(500);
  });

  test.each([
    ["the same instant", 0],
    ["a fast double-tap", 120],
    ["just before the delay ends", 499],
  ])("ignores the check at %s", (_, elapsedMs) => {
    expect(resignConfirmArmed(1000, 1000 + elapsedMs)).toBe(false);
  });

  test.each([
    ["the moment the delay ends", 500],
    ["a considered press", 2000],
  ])("accepts the check at %s", (_, elapsedMs) => {
    expect(resignConfirmArmed(1000, 1000 + elapsedMs)).toBe(true);
  });
});
