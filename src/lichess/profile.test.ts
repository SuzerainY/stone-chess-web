import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { decodeProfile } from "./profile";

const recorded: unknown = JSON.parse(readFileSync(new URL("./testdata/user.json", import.meta.url), "utf8"));

describe("decodeProfile", () => {
  test("reads the blitz and rapid perfs of a recorded profile", () => {
    expect(decodeProfile(recorded)).toEqual({
      perfs: {
        blitz: { rating: 3000, games: 0, provisional: true },
        rapid: { rating: 2373, games: 2, provisional: true },
      },
    });
  });

  test("leaves out a perf that is missing", () => {
    const json = { perfs: { rapid: { rating: 2100, games: 40 } } };
    expect(decodeProfile(json)).toEqual({ perfs: { rapid: { rating: 2100, games: 40, provisional: false } } });
  });

  test.each([
    ["an error object", { error: "Not found" }],
    ["a profile without perfs", { count: { all: 3 } }],
  ])("rejects %s", (_, json) => {
    expect(decodeProfile(json)).toBeUndefined();
  });
});
