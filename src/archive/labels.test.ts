import { describe, expect, test } from "vitest";

import { appendixLetter, labels, referenceNumbers } from "./labels";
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

describe("labels", () => {
  test("numbers sections, and figures and tables each in their own order", () => {
    expect(Object.fromEntries(labels(fixturePaper))).toEqual({
      method: "Section 1",
      results: "Section 2",
      limits: "Section 3",
      "what-didnt-work": "Section 4",
      "gain-by-men": "Table 1",
      "gain-bars": "Figure 1",
      concentration: "Figure 2",
      "example-rule": "Appendix A",
    });
  });

  test("numbers a subsection after its section", () => {
    const named = labels(withSubsections);
    expect([named.get("parts"), named.get("first-part"), named.get("second-part"), named.get("results")]).toEqual([
      "Section 2",
      "Section 2.1",
      "Section 2.2",
      "Section 3",
    ]);
  });

  test("letters appendices in order", () => {
    expect([0, 1, 2].map(appendixLetter)).toEqual(["A", "B", "C"]);
  });

  test("numbers references in the order they are listed", () => {
    expect(Object.fromEntries(referenceNumbers(fixturePaper))).toEqual({ talkchess: 1 });
  });
});
