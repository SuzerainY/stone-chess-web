import { describe, expect, test } from "vitest";

import { fixtureDraftEdition, fixtureEdition } from "@/archive/testdata/fixture-editions";
import { fixtureDraft, fixturePaper } from "@/archive/testdata/fixture-paper";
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

  test("marks a draft's title and description with its status, and leaves other papers' alone", () => {
    const draft = fixtureDraft;
    expect(archiveContent.markedTitle(draft)).toBe(`Draft: ${fixturePaper.title}`);
    expect(archiveContent.markedDescription(draft, "Abstract.")).toBe(`${archiveContent.statusNotices.draft} Abstract.`);
    expect(archiveContent.markedTitle(fixturePaper)).toBe(fixturePaper.title);
    expect(archiveContent.markedDescription(fixturePaper, "Abstract.")).toBe("Abstract.");
  });

  test("names an edition in its title, so two editions with one title can be told apart", () => {
    expect(archiveContent.markedTitle(fixtureEdition("2.0.0"))).toBe(`${fixturePaper.title} (position types 2.0.0)`);
    expect(archiveContent.markedTitle(fixtureDraftEdition("3.0.0"))).toBe(`Draft: ${fixturePaper.title} (position types 3.0.0)`);
  });

  test("says a draft's results are preliminary", () => {
    expect(archiveContent.statusNotices.draft).toMatch(/^Draft: preliminary results\./);
  });

  test("asks whoever copies a paper's link to credit its authors, naming its license", () => {
    expect(copy.linkCopied("Stone Chess", "CC BY 4.0")).toBe(
      "Link copied. If you quote or reuse this paper, please credit Stone Chess. Its text is licensed CC BY 4.0.",
    );
    expect(copy.linkCopied("Stone Chess", undefined)).toBe(
      "Link copied. If you quote or reuse this paper, please credit Stone Chess.",
    );
  });

  test("gives the link to copy by hand when the clipboard fails", () => {
    expect(copy.linkNotCopied("https://stonechess.com/archive/x")).toContain("https://stonechess.com/archive/x");
  });

  test("states data and code licences by their full names", () => {
    expect(copy.evidenceLicence({ data: "CC0-1.0", code: "MIT" })).toBe("Data CC0 1.0 · Code MIT");
  });
});
