import { describe, expect, test } from "vitest";

import { positionTypes2 } from "@/content/papers/position-types-list";
import { positionTypeThemes2 } from "@/content/papers/position-types-themes";

import type { TypeEntryBlock } from "./type-entry";
import { fixtureExamples } from "./testdata/position-types/examples";
import { themeProblems, typeSections } from "./type-sections";

const examples = fixtureExamples([]);
const sections = typeSections(positionTypes2, examples, positionTypeThemes2, new Map([["outpost", ["A limit."]]]));

function entries(id: string): readonly TypeEntryBlock[] {
  return (sections.find((section) => section.id === id)?.blocks ?? []).filter(
    (block): block is TypeEntryBlock => block.kind === "type-entry",
  );
}

describe("typeSections", () => {
  test("puts every type outside the context set in exactly one theme", () => {
    expect(themeProblems(positionTypes2, positionTypeThemes2)).toEqual([]);
  });

  test("reports a type no theme holds, and a theme with its bits backwards", () => {
    const [, ...rest] = positionTypeThemes2.themes;
    const themes = { ...positionTypeThemes2, themes: [{ id: "material", title: "M", bits: [19, 11] as const }, ...rest] };
    expect(themeProblems(positionTypes2, themes)).toContain("edge-few-pawns is not in exactly one theme");
    expect(themeProblems(positionTypes2, themes)).toContain("material has its bits backwards");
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
    expect(sections[0]?.blocks.map((block) => block.kind)).toEqual(["context-types"]);
  });

  test("gives the 30 other types one entry each, in bit order", () => {
    const bits = sections.slice(1).flatMap((section) => entries(section.id).map((block) => block.type.bit));
    expect(bits).toEqual(Array.from({ length: 30 }, (_, at) => at + 11));
  });

  test("gives each entry the paper's text on what it does not capture", () => {
    expect(entries("pieces")[0]?.limits).toEqual(["A limit."]);
    expect(entries("kings")[0]?.limits).toBeUndefined();
  });
});
