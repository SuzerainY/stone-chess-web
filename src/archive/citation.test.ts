import { describe, expect, test } from "vitest";

import { bibtex, plainText } from "./citation";
import { fn, frac, mi, mn } from "./math";
import { fixturePaper } from "./testdata/fixture-paper";

const lead = { title: fixturePaper.title, statusNotice: undefined };

describe("bibtex", () => {
  test("cites the page as a versioned web document by Stone Chess, naming who is accountable in the note", () => {
    expect(bibtex(fixturePaper, "https://stonechess.com", lead)).toBe(
      [
        "@misc{stonechess-label-depth-fixture,",
        "  title = {{A fixture paper for the archive's tests}},",
        "  author = {{Stone Chess}},",
        "  year = {2026},",
        "  howpublished = {\\url{https://stonechess.com/archive/label-depth-fixture}},",
        "  note = {Revision 2, updated 2026-12-29. Accountable: A. Owner (project owner)}",
        "}",
      ].join("\n"),
    );
  });

  test("escapes BibTeX's special characters and drops braces", () => {
    const entry = bibtex(fixturePaper, "https://stonechess.com", { ...lead, title: "50% of {gain} & more_x" });
    expect(entry).toContain("title = {{50\\% of gain \\& more\\_x}}");
  });

  test("leads the note with the paper's status notice when it has one", () => {
    expect(bibtex(fixturePaper, "https://stonechess.com", { ...lead, statusNotice: "Draft: preliminary results." })).toContain(
      "note = {Draft: preliminary results. Revision 2, updated 2026-12-29. Accountable: A. Owner (project owner)}",
    );
  });
});

describe("plainText", () => {
  test("reads links, code, maths and quoted figures as text and drops citations", () => {
    const gain = { set: "gain", file: "gain.txt" };
    expect(
      plainText([
        "See ",
        { label: "Play", href: "/play" },
        " and ",
        { code: "go nodes" },
        ": ",
        { math: fn("σ", frac(mi("s"), mn("145"))) },
        " cut ",
        { figure: "2.58%", source: gain },
        { cite: "talkchess" },
        ".",
      ]),
    ).toBe("See Play and go nodes: σ(s / 145) cut 2.58%.");
  });
});
