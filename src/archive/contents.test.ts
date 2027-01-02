import { describe, expect, test } from "vitest";

import { archiveContent } from "@/content/archive";

import { contents, currentHeading } from "./contents";
import { pageIds } from "./paper";
import { fixturePaper } from "./testdata/fixture-paper";

const withSubsections = {
  ...fixturePaper,
  sections: [
    ...fixturePaper.sections.slice(0, 1),
    {
      id: "parts",
      title: "Parts",
      blocks: [],
      subsections: [
        { id: "first-part", title: "First part", blocks: [] },
        { id: "second-part", title: "Second part", blocks: [] },
      ],
    },
    ...fixturePaper.sections.slice(1),
  ],
};

describe("contents", () => {
  const entries = contents(fixturePaper, archiveContent.labels);

  test("lists every section and page part once, in page order", () => {
    expect(entries.map((entry) => entry.id)).toEqual([
      pageIds.abstract,
      ...fixturePaper.sections.map((section) => section.id),
      pageIds.contributions,
      pageIds.references,
      ...fixturePaper.appendices.map((section) => section.id),
      pageIds.revisions,
      pageIds.cite,
    ]);
  });

  test("numbers sections and letters appendices as the page does", () => {
    expect(entries[1]?.label).toBe(`1. ${fixturePaper.sections[0]?.title}`);
    expect(entries.some((entry) => entry.label.startsWith("Appendix A. "))).toBe(true);
  });

  test("lists subsections under their section, numbered from it", () => {
    const labelled = contents(withSubsections, archiveContent.labels).map((entry) => entry.label);
    expect(labelled.slice(2, 5)).toEqual(["2. Parts", "2.1 First part", "2.2 Second part"]);
  });

  test("places each subsection one level inside its section, however deep", () => {
    const deep = {
      ...fixturePaper,
      sections: [
        {
          id: "parts",
          title: "Parts",
          blocks: [],
          subsections: [
            { id: "part", title: "Part", blocks: [], subsections: [{ id: "detail", title: "Detail", blocks: [] }] },
            { id: "next-part", title: "Next part", blocks: [] },
          ],
        },
      ],
    };
    const placed = contents(deep, archiveContent.labels).map(({ label, depth }) => [label, depth]);
    expect(placed.slice(1, 5)).toEqual([
      ["1. Parts", 0],
      ["1.1 Part", 1],
      ["1.1.1 Detail", 2],
      ["1.2 Next part", 1],
    ]);
  });

  test("keeps page parts and appendices at the top level", () => {
    expect(new Set(entries.map((entry) => entry.depth))).toEqual(new Set([0]));
  });

  test("leaves out references when the paper has none", () => {
    const without = contents({ ...fixturePaper, references: [] }, archiveContent.labels);
    expect(without.map((entry) => entry.id)).not.toContain(pageIds.references);
  });

  test("leaves out contributions when the paper has none", () => {
    const without = contents({ ...fixturePaper, contributions: undefined }, archiveContent.labels);
    expect(without.map((entry) => entry.id)).not.toContain(pageIds.contributions);
  });
});

describe("currentHeading", () => {
  const headings = [
    { id: "abstract", top: -500 },
    { id: "method", top: 60 },
    { id: "versions", top: 400 },
    { id: "cite", top: 600 },
  ];
  const reading = { line: 80, atEnd: false, target: "" };

  test("is the last heading above the reading line", () => {
    expect(currentHeading(headings, reading)).toBe("method");
  });

  test("is the first heading before any has been reached", () => {
    expect(currentHeading([{ id: "abstract", top: 200 }], reading)).toBe("abstract");
  });

  test("is the last heading at the end of the page, which it can't scroll past", () => {
    expect(currentHeading(headings, { ...reading, atEnd: true })).toBe("cite");
  });

  test("is the heading a reader jumped to when the page ends before it reaches the line", () => {
    expect(currentHeading(headings, { ...reading, atEnd: true, target: "versions" })).toBe("versions");
  });
});
