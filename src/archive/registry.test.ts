import { describe, expect, test } from "vitest";

import type { Paper } from "./paper";
import { newestFirst, paperWithSlug, sharedSlugs } from "./registry";
import { fixtureEdition } from "./testdata/fixture-editions";
import { fixtureDraft, fixturePaper } from "./testdata/fixture-paper";

const older: Paper = { ...fixturePaper, slug: "older", revisions: [{ date: "2026-11-01", summary: "a" }] };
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

describe("sharedSlugs", () => {
  test("names a slug two papers use, as two editions of one version do", () => {
    expect(sharedSlugs([...papers, fixtureEdition("2.0.0"), fixtureEdition("2.0.0")])).toEqual(["position-types-2.0.0"]);
  });

  test("is empty when every paper has its own", () => {
    expect(sharedSlugs([...papers, fixtureEdition("2.0.0"), fixtureEdition("2.1.0")])).toEqual([]);
  });
});
