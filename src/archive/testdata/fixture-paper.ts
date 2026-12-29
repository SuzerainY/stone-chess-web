import { join } from "node:path";

import { evidenceReader } from "../evidence";
import { fn, frac, mi, mn, mo, row, sub } from "../math";
import type { DraftPaper, EvidenceRef, PublishedPaper } from "../paper";

export const fixtureEvidence = evidenceReader(join(__dirname, "evidence"));

const gain: EvidenceRef = { set: "gain", file: "gain.txt" };

const sigmoid = fn("σ", frac(mi("s"), mn("145")));

export const fixturePaper: PublishedPaper = {
  slug: "label-depth-fixture",
  kind: "note",
  title: "A fixture paper for the archive's tests",
  authors: "Stone Chess",
  license: "CC BY 4.0",
  contributions: {
    accountable: { name: "A. Owner", role: "project owner", statement: "Approves this page and answers for it." },
    disclosure: ["The agents are AI models working under role briefs, not people."],
    groups: [
      {
        context: "In the paper's session",
        agents: [
          { name: "Angela", role: "product lead", model: "a language model" },
          { name: "Chad", role: "lead developer", model: "a language model" },
          { name: "Murphy", role: "chess consultant", model: "a language model" },
        ],
        credits: [
          { by: ["Angela"], work: ["framed the question"] },
          { by: ["Chad"], work: ["built the figures", "checked the hashes"] },
          { by: ["Murphy"], work: ["read the results"] },
        ],
      },
      {
        context: "In the engine session",
        agents: [
          { name: "Angela", role: "product lead", model: "two language models" },
          { name: "Chad", role: "lead developer", model: "a language model" },
          { name: "Murphy", role: "chess consultant", model: "a language model" },
        ],
        credits: [{ by: ["Angela", "Chad", "Murphy"], work: ["ran the self-play"] }],
      },
    ],
  },
  status: "in-progress",
  published: "2026-12-29",
  abstract: ["Deeper labels cut the error by ", { figure: "2.58%", source: gain }, " on synthetic data."],
  findings: [["Few men gain most; see ", { ref: "gain-by-men" }, "."]],
  outlook: ["Next, we will test deeper labels."],
  sections: [
    {
      id: "method",
      title: "Method",
      blocks: [
        {
          kind: "paragraph",
          text: [
            "A label's win chance is ",
            { math: sigmoid },
            ", compared with the result as in ",
            { cite: "talkchess" },
            "; see ",
            { ref: "gain-by-men" },
            ", ",
            { ref: "gain-bars" },
            ", ",
            { ref: "concentration" },
            " and the ",
            { label: "limits", href: "#limits" },
            ".",
          ],
        },
        { kind: "equation", math: row(sub(mi("E"), mi("k")), mo("="), sigmoid) },
        { kind: "list", items: [["Positions come from ", { label: "Play", href: "/play" }, " games."]] },
      ],
    },
    {
      id: "results",
      title: "Results",
      blocks: [
        {
          kind: "table",
          id: "gain-by-men",
          caption: ["Gain by men."],
          columns: ["Band", "Positions", "Gain"],
          rows: [
            ["few men", "400", "4.20%"],
            ["many men", "600", "1.50%"],
            [
              "gap",
              "",
              { value: "2.70%", derivation: { kind: "difference", of: [4.2, 1.5], label: "Gap = few men less many men" } },
            ],
          ],
          source: gain,
        },
        {
          kind: "figure",
          id: "gain-bars",
          caption: ["Gain by men, with an interval for few men."],
          chart: {
            kind: "bars",
            valueLabel: "Gain",
            unit: "%",
            bars: [
              { label: "few men", value: 4.2, interval: [3.9, 4.5] },
              { label: "many men", value: 1.5 },
            ],
            reference: { label: "Rule", value: 2 },
          },
          source: gain,
        },
        {
          kind: "figure",
          id: "concentration",
          caption: ["Share of the gain held by the most-changed positions."],
          chart: {
            kind: "lines",
            xLabel: "Positions",
            yLabel: "Gain",
            unit: "%",
            series: [
              { label: "Measured", kind: "measured", points: [[0, 0], [10, 63, [60, 66]], [100, 100]] },
              { label: "Null model", kind: "reference", points: [[0, 0], [10, 80], [100, 100]] },
            ],
          },
          source: gain,
        },
        {
          kind: "pending",
          what: ["Whether deeper labels make a stronger net."],
          rule: ["Adopt 20k if the mean is at least +5 nElo with one-sided t of at least 1.796."],
          ruleFixed: "2026-12-27",
        },
      ],
    },
    { id: "limits", title: "Limits", blocks: [{ kind: "paragraph", text: ["The data are synthetic."] }] },
    { id: "what-didnt-work", title: "What didn't work", blocks: [{ kind: "paragraph", text: ["Nothing yet."] }] },
  ],
  appendices: [
    {
      id: "example-rule",
      title: "Rule for example positions",
      blocks: [{ kind: "paragraph", text: ["Examples are drawn once, by a fixed seed."] }],
    },
  ],
  evidence: [{ set: "gain", licence: { data: "CC0-1.0", code: "MIT" } }],
  references: [
    {
      id: "talkchess",
      authors: "A TalkChess poster",
      title: "Training on positions whose score changes between depths",
      href: "https://talkchess.com/",
      accessed: "2026-12-28",
    },
  ],
  versions: [
    { date: "2026-12-28", summary: "First version." },
    { date: "2026-12-29", summary: "Added the 12-seed result." },
  ],
};

export const fixtureDraft: DraftPaper = { ...fixturePaper, status: "draft", published: undefined };
