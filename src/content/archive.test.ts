import { describe, expect, test } from "vitest";

import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;

describe("archive copy", () => {
  test.each([
    [["Chad"], "Chad:"],
    [["Angela", "Chad"], "Angela and Chad:"],
    [["Angela", "Chad", "Murphy"], "Angela, Chad and Murphy:"],
  ])("credits %j as %s", (names, text) => {
    expect(copy.credited(names)).toBe(text);
  });

  test("states data and code licences by their full names", () => {
    expect(copy.evidenceLicence({ data: "CC0-1.0", code: "MIT" })).toBe("Data CC0 1.0 · Code MIT");
  });
});
