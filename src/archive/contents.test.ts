import { describe, expect, test } from "vitest";

import { archiveContent } from "@/content/archive";

import { contents, currentHeading } from "./contents";
import { pageIds } from "./paper";
import { fixturePaper } from "./testdata/fixture-paper";

describe("contents", () => {
  const entries = contents(fixturePaper, archiveContent.labels);

  test("lists every section and page part once, in page order", () => {
    expect(entries.map((entry) => entry.id)).toEqual([
      pageIds.abstract,
      ...fixturePaper.sections.map((section) => section.id),
      pageIds.contributions,
      pageIds.references,
      ...fixturePaper.appendices.map((section) => section.id),
      pageIds.versions,
      pageIds.cite,
    ]);
  });

  test("numbers sections and letters appendices as the page does", () => {
    expect(entries[1]?.label).toBe(`1. ${fixturePaper.sections[0]?.title}`);
    expect(entries.some((entry) => entry.label.startsWith("Appendix A. "))).toBe(true);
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
