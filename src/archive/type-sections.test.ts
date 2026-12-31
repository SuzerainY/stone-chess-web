import { describe, expect, test } from "vitest";

import { positionTypeLayout2 } from "@/content/papers/position-types-layout";
import { positionTypes2 } from "@/content/papers/position-types-list";

import type { TypeEntryBlock } from "./type-entry";
import { fixtureExamples } from "./testdata/position-types/examples";
import { layoutProblems, typeSections, type TypeLayout } from "./type-sections";

const examples = fixtureExamples(["outpost"]);
const texts = new Map([["outpost", { limits: ["A limit."], captions: { "near-miss": ["Nearly."] } }]]);
const sections = typeSections(positionTypes2, examples, positionTypeLayout2, texts);

function entries(id: string): readonly TypeEntryBlock[] {
  return (sections.find((section) => section.id === id)?.blocks ?? []).filter(
    (block): block is TypeEntryBlock => block.kind === "type-entry",
  );
}

describe("typeSections", () => {
  test("has a layout that puts every type outside the context set in exactly one theme", () => {
    expect(layoutProblems(positionTypes2, examples, positionTypeLayout2, texts)).toEqual([]);
  });

  test("reports a type no theme holds, and a theme with its bits backwards", () => {
    const [, ...rest] = positionTypeLayout2.themes;
    const layout: TypeLayout = {
      ...positionTypeLayout2,
      themes: [{ id: "material", title: "M", intro: [], bits: [19, 11] }, ...rest],
    };
    expect(layoutProblems(positionTypes2, examples, layout, new Map())).toEqual([
      "edge-few-pawns is not in exactly one theme",
      "extra-piece-ending is not in exactly one theme",
      "bishop-pair-edge is not in exactly one theme",
      "opposite-bishops is not in exactly one theme",
      "imb-queen-v-two-rooks is not in exactly one theme",
      "imb-rook-v-bishop-and-knight is not in exactly one theme",
      "imb-exchange is not in exactly one theme",
      "imb-queen-v-three-minors is not in exactly one theme",
      "imb-piece-for-pawns is not in exactly one theme",
      "material has its bits backwards",
    ]);
  });

  test("reports a hidden note no type has, a replaced note the type lacks, and a caption with no board of its role", () => {
    const layout = { ...positionTypeLayout2, hiddenNotes: ["Not the Middle start"] };
    const wrong = new Map([
      ["thin-shield", { replacesNotes: ["Limits"] }],
      ["rook-ending", { captions: { "near-miss": ["Nearly."] } }],
      ["no-such-type", {}],
    ]);
    expect(layoutProblems(positionTypes2, examples, layout, wrong)).toEqual([
      "no type has a note Not the Middle start to hide",
      "thin-shield has no note Limits",
      "rook-ending has a near-miss caption but no near-miss board",
      "the paper has text for no-such-type, which the list does not hold",
    ]);
  });

  test("opens with the context types, then the themes in the outline's order", () => {
    expect(sections.map((section) => section.id)).toEqual([
      "context",
      "material",
      "pawn-structure",
      "kings",
      "pieces",
      "endings",
      "side-to-move",
    ]);
    expect(sections[0]?.blocks.map((block) => block.kind)).toEqual(["paragraph", "context-types"]);
  });

  test("gives the 30 other types one entry each, in bit order", () => {
    const bits = sections.slice(1).flatMap((section) => entries(section.id).map((block) => block.type.bit));
    expect(bits).toEqual(Array.from({ length: 30 }, (_, at) => at + 11));
  });

  test("gives each entry the paper's text on what it does not capture and its captions", () => {
    expect(entries("pieces")[0]?.limits).toEqual(["A limit."]);
    expect(entries("pieces")[0]?.captions).toEqual({ "near-miss": ["Nearly."] });
    expect(entries("kings")[0]?.limits).toBeUndefined();
  });

  test("cites the boards' evidence once a section, after its last entry and on the context table", () => {
    const source = { set: "boards", file: "examples.json" };
    const cited = typeSections(positionTypes2, examples, { ...positionTypeLayout2, source }, texts);
    const sources = cited.map((section) =>
      section.blocks.flatMap((block) => ("source" in block && block.source !== undefined ? [block.kind] : [])),
    );
    expect(sources).toEqual(cited.map((section) => [section.id === "context" ? "context-types" : "type-entry"]));
    expect(cited.map((section) => section.blocks.at(-1))).toEqual(
      cited.map(() => expect.objectContaining({ source })),
    );
  });

  test("hides the notes that compare a rule with internal training code", () => {
    const shown = sections.flatMap((section) => section.id === "context" ? [] : entries(section.id)).flatMap((entry) => entry.notes);
    expect(shown.map((note) => note.label).toSorted()).toEqual(["Limits", "Limits", "Not covered"]);
  });
});
