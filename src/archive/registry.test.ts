import { describe, expect, test } from "vitest";

import type { Paper } from "./paper";
import { draftsSwitch, shownPaper, shownPapers } from "./registry";
import { fixturePaper } from "./testdata/fixture-paper";

const older: Paper = { ...fixturePaper, slug: "older", versions: [{ date: "2026-11-01", summary: "a" }] };
const draft: Paper = { ...fixturePaper, slug: "draft", status: "draft" };
const papers = [older, draft, fixturePaper];

describe("shownPapers", () => {
  test("leaves drafts out unless the build turns them on", () => {
    expect(shownPapers(papers, {}).map((paper) => paper.slug)).toEqual(["label-depth-fixture", "older"]);
    expect(shownPapers(papers, { [draftsSwitch]: "0" }).map((paper) => paper.slug)).not.toContain("draft");
    expect(shownPapers(papers, { [draftsSwitch]: "1" }).map((paper) => paper.slug)).toContain("draft");
  });

  test("lists the most recently updated first", () => {
    expect(shownPapers(papers, { [draftsSwitch]: "1" }).map((paper) => paper.slug)).toEqual([
      "draft",
      "label-depth-fixture",
      "older",
    ]);
  });

  test("finds a shown paper by slug, and no draft by default", () => {
    expect(shownPaper(papers, {}, "older")).toBe(older);
    expect(shownPaper(papers, {}, "draft")).toBeUndefined();
  });
});
