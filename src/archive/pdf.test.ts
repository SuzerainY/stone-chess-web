import { describe, expect, test } from "vitest";

import type { Paper, Section } from "./paper";
import {
  currentPdf,
  manifestText,
  paperDigest,
  pdfProblems,
  pdfState,
  sha256,
  withRecord,
  type PdfManifest,
  type PdfStore,
} from "./pdf";
import { fixtureDraft, fixturePaper } from "./testdata/fixture-paper";
import type { ListedType } from "./type-list";

const siteUrl = "https://stonechess.com";
const bytes = Buffer.from("%PDF-1.7 fixture");
const published: Paper = fixturePaper;
const draft: Paper = { ...fixtureDraft, slug: "draft-fixture" };

function storeWith(manifest: PdfManifest, files: Readonly<Record<string, Buffer>>): PdfStore {
  return { manifest, file: (slug) => files[slug] };
}

const queensOff: ListedType = {
  bit: 0,
  name: "queens-off",
  family: "queens",
  context: true,
  sentence: "No queens are on the board.",
  rule: { text: "Queens 0.", items: [] },
  notes: [],
  familyText: "",
  checked: "by code.",
};

const contextSection = (limit: string): Section => ({
  id: "context",
  title: "Context",
  blocks: [
    { kind: "context-types", types: [queensOff], limits: new Map([["queens-off", [limit]]]), hiddenNotes: [], boards: [] },
  ],
});

const madeFrom = (paper: Paper) => ({ content: paperDigest(paper, siteUrl), pdf: sha256(bytes) });
const current = storeWith({ [published.slug]: madeFrom(published) }, { [published.slug]: bytes });

describe("paperDigest", () => {
  test("changes when the paper's content or the site's address changes", () => {
    const digest = paperDigest(published, siteUrl);
    expect(paperDigest({ ...published }, siteUrl)).toBe(digest);
    expect(paperDigest({ ...published, title: `${published.title}.` }, siteUrl)).not.toBe(digest);
    expect(paperDigest(published, "https://example.com")).not.toBe(digest);
  });

  test("changes when only a context type's limit does, which the paper holds in a map", () => {
    const withLimit = (limit: string): Paper => ({ ...published, sections: [contextSection(limit)] });
    expect(paperDigest(withLimit("one"), siteUrl)).not.toBe(paperDigest(withLimit("two"), siteUrl));
  });
});

describe("pdfState", () => {
  test("is current when the manifest matches both the paper and the file", () => {
    expect(pdfState(published, siteUrl, current)).toBe("current");
    expect(currentPdf(published, siteUrl, current)).toBe(bytes);
  });

  test.each([
    ["no manifest entry", storeWith({}, { [published.slug]: bytes }), "missing"],
    ["no file", storeWith({ [published.slug]: madeFrom(published) }, {}), "missing"],
    [
      "different content",
      storeWith({ [published.slug]: madeFrom({ ...published, title: "Older" }) }, { [published.slug]: bytes }),
      "stale",
    ],
    [
      "different bytes",
      storeWith({ [published.slug]: madeFrom(published) }, { [published.slug]: Buffer.from("%PDF other") }),
      "altered",
    ],
  ] as const)("is not current with %s, and offers no file", (_, store, state) => {
    expect(pdfState(published, siteUrl, store)).toBe(state);
    expect(currentPdf(published, siteUrl, store)).toBeUndefined();
  });
});

describe("pdfProblems", () => {
  test("names every published paper without a current PDF", () => {
    expect(pdfProblems([published], siteUrl, current)).toEqual([]);
    expect(pdfProblems([published], siteUrl, storeWith({}, {}))).toEqual([`${published.slug} has no PDF`]);
    expect(pdfProblems([{ ...published, title: "Edited" }], siteUrl, current)).toEqual([
      `${published.slug} has a PDF made from different content`,
    ]);
  });

  test("exempts drafts, so their text can change without a new PDF", () => {
    expect(pdfProblems([draft], siteUrl, storeWith({}, {}))).toEqual([]);
  });
});

describe("the manifest", () => {
  test("replaces a paper's record and keeps the slugs in order", () => {
    const record = { content: "c", pdf: "p" };
    const manifest = withRecord({ zeta: record, alpha: { content: "old", pdf: "old" } }, "alpha", record);
    expect(Object.keys(manifest)).toEqual(["alpha", "zeta"]);
    expect(manifest.alpha).toEqual(record);
  });

  test("is written as indented JSON ending in a newline", () => {
    expect(manifestText({ alpha: { content: "c", pdf: "p" } })).toBe(
      '{\n  "alpha": {\n    "content": "c",\n    "pdf": "p"\n  }\n}\n',
    );
  });
});
