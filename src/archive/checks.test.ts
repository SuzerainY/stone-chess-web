import { describe, expect, test } from "vitest";

import { paperProblems, type EvidenceReader } from "./checks";
import type { Block, Paper, Section } from "./paper";
import { fixtureEvidence, fixturePaper } from "./testdata/fixture-paper";

function withSection(paper: Paper, id: string, blocks: readonly Block[]): Paper {
  return { ...paper, sections: paper.sections.map((section) => (section.id === id ? { ...section, blocks } : section)) };
}

function withoutSection(paper: Paper, id: string): Paper {
  return { ...paper, sections: paper.sections.filter((section) => section.id !== id) };
}

function limitsSaying(text: (Block & { kind: "paragraph" })["text"]): Paper {
  return withSection(fixturePaper, "limits", [{ kind: "paragraph", text }]);
}

const method = fixturePaper.sections[0] as Section;
const results = fixturePaper.sections[1] as Section;
const gain = { set: "gain", file: "gain.txt" };
const contributions = fixturePaper.contributions;

const brokenPapers: readonly (readonly [string, Paper, string])[] = [
  ["a slug with capitals", { ...fixturePaper, slug: "Label-Depth" }, "slug Label-Depth"],
  ["no licence past draft", { ...fixturePaper, license: undefined }, "states its licence"],
  ["no authors past draft", { ...fixturePaper, authors: undefined }, "names its authors"],
  ["no contribution statement past draft", { ...fixturePaper, contributions: undefined }, "contribution statement"],
  [
    "a contribution statement with no accountable name",
    {
      ...fixturePaper,
      contributions: contributions && { ...contributions, accountable: { name: " ", role: "project owner" } },
    },
    "names the accountable person",
  ],
  [
    "versions out of order",
    {
      ...fixturePaper,
      versions: [
        { date: "2026-12-29", summary: "b" },
        { date: "2026-12-28", summary: "a" },
      ],
    },
    "versions are not in date order",
  ],
  ["a version date that is not a date", { ...fixturePaper, versions: [{ date: "2026-13-45", summary: "a" }] }, "2026-13-45"],
  [
    "a citation in the abstract",
    { ...fixturePaper, abstract: ["As in ", { cite: "talkchess" }] },
    "the abstract cites or refers",
  ],
  ["no Limits section", withoutSection(fixturePaper, "limits"), "the required section limits is missing"],
  [
    "no What didn't work section",
    withoutSection(fixturePaper, "what-didnt-work"),
    "the required section what-didnt-work is missing",
  ],
  ["pending results in a complete paper", { ...fixturePaper, status: "complete" }, "still has pending results"],
  [
    "a section using one of the page's own ids",
    { ...fixturePaper, sections: [...fixturePaper.sections, { id: "references", title: "x", blocks: [] }] },
    "the id references is used twice",
  ],
  ["a reference to nothing", limitsSaying([{ ref: "nowhere" }]), "the reference to nowhere points at nothing"],
  ["a citation of an unlisted work", limitsSaying([{ cite: "nobody" }]), "the citation nobody is not in the references"],
  ["a listed work never cited", withSection(fixturePaper, "method", method.blocks.slice(1)), "talkchess is never cited"],
  [
    "a figure never referred to",
    withSection(fixturePaper, "method", method.blocks.slice(1)),
    "gain-bars is never referred to in the text",
  ],
  [
    "a link to a missing anchor",
    limitsSaying([{ label: "x", href: "#nowhere" }]),
    "the link #nowhere points at no section, figure or table",
  ],
  [
    "a quoted figure that is not in its source",
    { ...fixturePaper, abstract: [{ figure: "2.59%", source: gain }] },
    '"2.59%" is not in gain.txt',
  ],
  [
    "a table cell that is not in its source",
    withSection(
      fixturePaper,
      "results",
      results.blocks.map((block) => (block.kind === "table" ? { ...block, rows: [["few men", "401", "4.20%"]] } : block)),
    ),
    '"401" is not in gain.txt',
  ],
  [
    "a quoted source that is not an output",
    { ...fixturePaper, abstract: [{ figure: "main", source: { set: "gain", file: "gain.go.txt" } }] },
    "gain/gain.go.txt is not an output in its provenance",
  ],
  [
    "an interval that misses its value",
    withSection(
      fixturePaper,
      "results",
      results.blocks.map((block) =>
        block.kind === "figure" && block.chart.kind === "bars"
          ? { ...block, chart: { ...block.chart, bars: [{ label: "few men", value: 4.2, interval: [1, 2] }] } }
          : block,
      ),
    ),
    "gain-bars: the interval of few men does not contain its value",
  ],
  ["a machine path in the text", limitsSaying(["Read C:/Users/someone/x"]), "the paper holds a machine path"],
  ["a home directory in the text", limitsSaying(["See /home/someone/x"]), "the paper holds a machine path"],
];

describe("paperProblems", () => {
  test("finds nothing wrong with the fixture paper", () => {
    expect(paperProblems(fixturePaper, fixtureEvidence)).toEqual([]);
  });

  test("lets a draft leave its authors, licence and contribution statement open", () => {
    const draft: Paper = {
      ...fixturePaper,
      status: "draft",
      authors: undefined,
      license: undefined,
      contributions: undefined,
    };
    expect(paperProblems(draft, fixtureEvidence)).toEqual([]);
  });

  test.each([
    ["name", { name: " " }],
    ["role", { role: "" }],
    ["model", { model: "" }],
    ["description", { work: " " }],
  ])("reports an AI contribution with no %s", (field, blanked) => {
    const [first, ...rest] = contributions?.agents ?? [];
    const paper: Paper = {
      ...fixturePaper,
      contributions: contributions && first && { ...contributions, agents: [{ ...first, ...blanked }, ...rest] },
    };
    expect(paperProblems(paper, fixtureEvidence)).toEqual([`AI contribution 1 has no ${field}`]);
  });

  test.each(brokenPapers)("reports %s", (_, paper, problem) => {
    expect(paperProblems(paper, fixtureEvidence).join("\n")).toContain(problem);
  });

  test("accepts links to the home page, the archive and evidence, and web addresses with /home/ in them", () => {
    const linked = limitsSaying([
      { label: "home", href: "/" },
      { label: "archive", href: "/archive" },
      { label: "evidence", href: "/archive/label-depth-fixture/evidence/gain/gain.txt" },
      { label: "web", href: "https://example.org/home/page" },
    ]);
    expect(paperProblems(linked, fixtureEvidence)).toEqual([]);
  });

  test("reports evidence whose bytes no longer match the provenance", () => {
    const changed: EvidenceReader = (source) =>
      source.file === "gain.txt" ? Buffer.from(`${fixtureEvidence(source)?.toString()} `) : fixtureEvidence(source);
    expect(paperProblems(fixturePaper, changed)).toContain("gain/gain.txt does not match its SHA-256 in the provenance");
  });

  test("reports a set without a provenance file", () => {
    const missing: EvidenceReader = (source) =>
      source.file === "provenance.json" ? undefined : fixtureEvidence(source);
    expect(paperProblems(fixturePaper, missing)).toContain("gain/provenance.json is missing or incomplete");
  });

  test("reports a machine path inside the evidence", () => {
    const leaky: EvidenceReader = (source) =>
      source.file === "gain.go.txt" ? Buffer.from("// from /home/someone/stone\n") : fixtureEvidence(source);
    expect(paperProblems(fixturePaper, leaky)).toContain("gain holds a machine path");
  });
});
