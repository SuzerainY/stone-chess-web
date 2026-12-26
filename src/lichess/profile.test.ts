import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { decodeProfile, lacksAPerf, profileUnavailable, profileWith } from "./profile";

const recorded: unknown = JSON.parse(readFileSync(new URL("./testdata/user.json", import.meta.url), "utf8"));

describe("decodeProfile", () => {
  test("reads the rapid perf of a recorded profile, and leaves out blitz, which has no games behind its placeholder 3000", () => {
    expect(decodeProfile(recorded)).toEqual({ perfs: { rapid: { rating: 2373, provisional: true } } });
  });

  test("leaves out a perf that is missing", () => {
    const json = { perfs: { rapid: { rating: 2100, games: 40 } } };
    expect(decodeProfile(json)).toEqual({ perfs: { rapid: { rating: 2100, provisional: false } } });
  });

  test.each([
    ["an error object", { error: "Not found" }],
    ["a profile without perfs", { count: { all: 3 } }],
  ])("rejects %s", (_, json) => {
    expect(decodeProfile(json)).toBeUndefined();
  });
});

describe("profileWith and lacksAPerf", () => {
  const blitz = { rating: 2180, provisional: false };
  const rapid = { rating: 2323, provisional: false };

  test("sets one speed's rating and keeps the other's", () => {
    const both = profileWith(profileWith(profileUnavailable, "blitz", blitz), "rapid", rapid);
    expect(both).toEqual({ ok: true, profile: { perfs: { blitz, rapid } } });
    expect(profileWith(both, "blitz", { rating: 2177, provisional: false })).toEqual({
      ok: true,
      profile: { perfs: { blitz: { rating: 2177, provisional: false }, rapid } },
    });
  });

  test("finds a profile lacking a perf when it is unavailable or misses a speed the card shows", () => {
    expect(lacksAPerf(profileUnavailable)).toBe(true);
    expect(lacksAPerf(profileWith(profileUnavailable, "blitz", blitz))).toBe(true);
    expect(lacksAPerf(profileWith(profileWith(profileUnavailable, "blitz", blitz), "rapid", rapid))).toBe(false);
  });
});
