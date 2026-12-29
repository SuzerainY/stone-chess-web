import { describe, expect, test } from "vitest";

import { siteMap } from "./sitemap";
import { fixturePaper } from "./testdata/fixture-paper";

describe("siteMap", () => {
  test("lists the home page, Play, the archive and each paper with its last update", () => {
    expect(siteMap("https://stonechess.com", [fixturePaper])).toEqual([
      { url: "https://stonechess.com" },
      { url: "https://stonechess.com/play" },
      { url: "https://stonechess.com/archive", lastModified: "2026-12-29" },
      { url: "https://stonechess.com/archive/label-depth-fixture", lastModified: "2026-12-29" },
    ]);
  });
});
