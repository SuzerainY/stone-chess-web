import { describe, expect, test } from "vitest";

import type { Paper } from "./paper";
import { newestFirst, paperWithSlug } from "./registry";
import { fixtureDraft, fixturePaper } from "./testdata/fixture-paper";

const older: Paper = { ...fixturePaper, slug: "older", versions: [{ date: "2026-11-01", summary: "a" }] };
const draft: Paper = { ...fixtureDraft, slug: "draft" };
const papers = [older, fixturePaper, draft];

describe("newestFirst", () => {
  test("lists the most recently updated first, drafts included", () => {
    expect(newestFirst(papers).map((paper) => paper.slug)).toEqual(["draft", "label-depth-fixture", "older"]);
  });
});

describe("paperWithSlug", () => {
  test("finds any paper by its slug, a draft included", () => {
    expect(paperWithSlug(papers, "older")).toBe(older);
    expect(paperWithSlug(papers, "draft")).toBe(draft);
    expect(paperWithSlug(papers, "nowhere")).toBeUndefined();
  });
});
