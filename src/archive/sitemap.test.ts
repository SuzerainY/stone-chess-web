import { describe, expect, test } from "vitest";

import { siteMap } from "./sitemap";
import { fixturePaper } from "./testdata/fixture-paper";

describe("siteMap", () => {
  test("lists only the home page and Play while no paper is shown", () => {
    expect(siteMap("https://stonechess.com", [])).toEqual([
      { url: "https://stonechess.com" },
      { url: "https://stonechess.com/play" },
    ]);
  });

  test("adds the archive and each shown paper with its last update", () => {
    expect(siteMap("https://stonechess.com", [fixturePaper]).slice(2)).toEqual([
      { url: "https://stonechess.com/archive", lastModified: "2026-12-29" },
      { url: "https://stonechess.com/archive/label-depth-fixture", lastModified: "2026-12-29" },
    ]);
  });
});
