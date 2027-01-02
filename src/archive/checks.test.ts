import { describe, expect, test } from "vitest";

import { paperProblems, type EvidenceReader } from "./checks";
import type { Block, Contributions, CreditGroup, Paper, Section } from "./paper";
import type { EvidenceLicence } from "./provenance";
import { fixtureEvidence, fixtureDraft, fixturePaper } from "./testdata/fixture-paper";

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
const contributions = fixturePaper.contributions as Contributions;
const [paperSession, engineSession] = contributions.groups;
const firstGroup = paperSession as CreditGroup;
const [angela, ...otherAgents] = firstGroup.agents;
const where = firstGroup.context;

function withContributions(changes: Partial<Contributions>): Paper {
  return { ...fixturePaper, contributions: { ...contributions, ...changes } };
}

function withFirstGroup(changes: Partial<CreditGroup>): Paper {
  return withContributions({ groups: [{ ...firstGroup, ...changes }, ...(engineSession ? [engineSession] : [])] });
}

function withResults(change: (block: Block) => Block): Paper {
  return withSection(fixturePaper, "results", results.blocks.map(change));
}

const brokenPapers: readonly (readonly [string, Paper, string])[] = [
  ["a slug with capitals", { ...fixturePaper, slug: "Label-Depth" }, "slug Label-Depth"],
  ["no licence past draft", { ...fixturePaper, license: undefined }, "states its licence"],
  ["no authors past draft", { ...fixturePaper, authors: undefined }, "names its authors"],
  ["no contribution statement past draft", { ...fixturePaper, contributions: undefined }, "contribution statement"],
  [
    "a contribution statement with no accountable name",
    withContributions({ accountable: { ...contributions.accountable, name: " " } }),
    "names the accountable person",
  ],
  [
    "an accountable person with no statement",
    withContributions({ accountable: { ...contributions.accountable, statement: "" } }),
    "says what the accountable person did",
  ],
  ["no disclosure of what the agents are", withContributions({ disclosure: [] }), "says what the AI agents are"],
  [
    "an AI agent credited with no work",
    withFirstGroup({ credits: [{ by: ["Angela"], work: ["all of it"] }] }),
    `${where}: Chad has no description of work`,
  ],
  [
    "work credited to an agent not listed in that session",
    withFirstGroup({ agents: [angela, ...otherAgents.slice(1)] }),
    `${where}: Chad is credited but not listed`,
  ],
  [
    "blank credited work",
    withFirstGroup({ credits: [{ by: ["Angela", "Chad", "Murphy"], work: [" "] }] }),
    `${where}: a credited piece of work is blank`,
  ],
  [
    "the same agents credited twice in a session",
    withFirstGroup({
      credits: [
        { by: ["Angela"], work: ["a"] },
        { by: ["Chad", "Murphy"], work: ["b"] },
        { by: ["Angela"], work: ["c"] },
      ],
    }),
    `${where}: Angela is credited twice`,
  ],
  ["an agent listed twice in a session", withFirstGroup({ agents: [angela, angela, ...otherAgents] }), `${where}: Angela is listed twice`],
  [
    "a session listed twice",
    withContributions({ groups: [firstGroup, firstGroup] }),
    `${where} is listed twice`,
  ],
  [
    "revisions out of order",
    {
      ...fixturePaper,
      revisions: [
        { date: "2026-12-29", summary: "b" },
        { date: "2026-12-28", summary: "a" },
      ],
    },
    "revisions are not in date order",
  ],
  [
    "a board whose position is not legal",
    withResults(() => ({
      kind: "boards",
      note: ["x"],
      boards: [{ name: "No kings", fen: "8/8/8/8/8/8/8/8 w - - 0 1", text: ["x"] }],
    })),
    "the board of No kings is not a legal position",
  ],
  [
    "a board whose last move could not have been played",
    withResults(() => ({
      kind: "boards",
      note: ["x"],
      boards: [{ name: "Wrong king", fen: "4k3/8/8/8/8/8/4K3/8 b - - 1 1", lastMove: ["e7", "e8"], text: ["x"] }],
    })),
    "the board of Wrong king has a last move that does not lead to its position",
  ],
  [
    "a publication date that no revision has",
    { ...fixturePaper, published: "2027-01-04" },
    "no revision is dated 2027-01-04, the day the paper was published",
  ],
  ["a revision date that is not a date", { ...fixturePaper, revisions: [{ date: "2026-13-45", summary: "a" }] }, "2026-13-45"],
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
    "a number in a table cell that is not in its source",
    withResults((block) => (block.kind === "table" ? { ...block, rows: [["few men", "401 (4.20%)"]] } : block)),
    "gain-by-men: 401 is not in gain.txt",
  ],
  [
    "a derived cell that does not follow from its operands",
    withResults((block) =>
      block.kind === "table"
        ? { ...block, rows: [[{ value: "2.80%", derivation: { kind: "difference", of: [4.2, 1.5], label: "Gap" } }]] }
        : block,
    ),
    "gain-by-men: 2.80% does not follow from its derivation",
  ],
  [
    "a derived cell whose operand is not in its source",
    withResults((block) =>
      block.kind === "table"
        ? { ...block, rows: [[{ value: "2.71%", derivation: { kind: "difference", of: [4.21, 1.5], label: "Gap" } }]] }
        : block,
    ),
    "gain-by-men: 4.21 is not in gain.txt",
  ],
  [
    "a bar whose value is not in its source",
    withResults((block) =>
      block.kind === "figure" && block.chart.kind === "bars"
        ? { ...block, chart: { ...block.chart, bars: [{ label: "few men", value: 4.3 }] } }
        : block,
    ),
    "gain-bars: 4.3 is not in gain.txt",
  ],
  [
    "a point interval that misses its value",
    withResults((block) =>
      block.kind === "figure" && block.chart.kind === "lines"
        ? {
            ...block,
            chart: {
              ...block.chart,
              series: [{ label: "Measured", kind: "measured", points: [[0, 0], [10, 63, [80, 100]]] }],
            },
          }
        : block,
    ),
    "concentration: the interval of Measured at 10 does not contain its value",
  ],
  ["evidence with no licence on the page", { ...fixturePaper, evidence: [] }, "evidence set gain has no licence"],
  [
    "a link to an evidence file its provenance does not list",
    limitsSaying([{ label: "the program", href: `/archive/${fixturePaper.slug}/evidence/gain/gain.go.txt` }]),
    "gain/gain.go.txt is not an output in its provenance",
  ],
  [
    "a link to evidence in a set with no licence on the page",
    limitsSaying([{ label: "the data", href: `/archive/${fixturePaper.slug}/evidence/other/data.txt` }]),
    "evidence set other has no licence",
  ],
  [
    "a licence for evidence never used",
    { ...fixturePaper, evidence: [...fixturePaper.evidence, { set: "other", licence: { data: "CC0-1.0", code: "MIT" } }] },
    "evidence set other is never used",
  ],
  [
    "a page licence that differs from the provenance",
    { ...fixturePaper, evidence: [{ set: "gain", licence: { data: "CC0-1.0", code: "Apache-2.0" } as unknown as EvidenceLicence }] },
    "gain: page and provenance licences differ",
  ],
  [
    "an appendix using a section's id",
    { ...fixturePaper, appendices: [{ id: "limits", title: "x", blocks: [] }] },
    "the id limits is used twice",
  ],
  [
    "a quoted source that is not an output",
    { ...fixturePaper, abstract: [{ figure: "main", source: { set: "gain", file: "gain.go.txt" } }] },
    "gain/gain.go.txt is not an output in its provenance",
  ],
  [
    "a bar interval that misses its value",
    withResults((block) =>
      block.kind === "figure" && block.chart.kind === "bars"
        ? { ...block, chart: { ...block.chart, bars: [{ label: "few men", value: 4.2, interval: [1, 2] }] } }
        : block,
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
      ...fixtureDraft,
      authors: undefined,
      license: undefined,
      contributions: undefined,
    };
    expect(paperProblems(draft, fixtureEvidence)).toEqual([]);
  });

  test.each([
    ["role", { role: "" }],
    ["model", { model: "" }],
  ])("reports an AI contribution with no %s", (field, blanked) => {
    const paper = withFirstGroup({ agents: [{ ...angela, ...blanked }, ...otherAgents] });
    expect(paperProblems(paper, fixtureEvidence)).toEqual([`${where}: AI contribution 1 has no ${field}`]);
  });

  test("reports an AI contribution with no name", () => {
    const paper = withFirstGroup({ agents: [{ ...angela, name: " " }, ...otherAgents] });
    expect(paperProblems(paper, fixtureEvidence)).toContain(`${where}: AI contribution 1 has no name`);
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

  test("matches a quoted count written with thousands separators against the plain digits in its source", () => {
    expect(paperProblems(limitsSaying([{ figure: "1,000", source: gain }]), fixtureEvidence)).toEqual([]);
    expect(paperProblems(limitsSaying([{ figure: "1,001", source: gain }]), fixtureEvidence)).toContain(
      '"1,001" is not in gain.txt',
    );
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
