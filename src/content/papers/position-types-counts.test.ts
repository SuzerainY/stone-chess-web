import { describe, expect, test } from "vitest";

import {
  closingProblems,
  headingProblems,
  labelProblems,
  sizeOnlyProblems,
  stepKey,
  stripProblems,
  type ThresholdGroup,
} from "@/archive/thresholds";
import { evidenceReader, evidenceRoot } from "@/archive/evidence";
import { countProblems, percentOf } from "@/archive/type-counts";
import { listedType } from "@/archive/type-list";
import { linkedReaching, linkProblems } from "@/archive/type-pairs";

import { positionTypesPaper2 } from "./position-types-2.0.0";
import {
  endgameShare,
  endgameTypes,
  labelDepthPositions,
  linkedPairs2,
  pairsBlock2,
  thresholdBlocks2,
  thresholds2,
  thresholdWords2,
  typeCounts2,
} from "./position-types-counts";
import { positionTypeLayout2 } from "./position-types-layout";
import { positionTypes2 } from "./position-types-list";

const stoneUses = positionTypesPaper2.sections.find((section) => section.id === "stone-uses");

const strips = (group: ThresholdGroup) => (group.kind === "edge" ? group.strips : [group.strip]);
const printedSteps = thresholdBlocks2.flatMap((block) =>
  block.groups.flatMap(strips).flatMap((strip) => [strip.tighter, strip.looser]),
);

describe("the position types 2.0.0 counts", () => {
  test("parse from the evidence files, with a step for each of the program's 79 rows", () => {
    expect(typeCounts2.types).toHaveLength(positionTypes2.types.length);
    expect(typeCounts2.steps).toHaveLength(79);
  });

  test("are a count of this list, or the fixture that stands in for it", () => {
    expect(typeCounts2.run.list).toBe(positionTypes2.list);
    expect(typeCounts2.run.fingerprint).toBe(positionTypes2.fingerprint);
  });

  test("agree with the list and with each other", () => {
    expect(countProblems(typeCounts2, positionTypes2)).toEqual([]);
    expect(stripProblems(positionTypes2, typeCounts2)).toEqual([]);
  });

  test("key each step uniquely by its type, clause, published value and the value it moves to", () => {
    const keys = typeCounts2.steps.map(stepKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("print the three steps that no longer fit their sentence, whatever their counts", () => {
    const misfits = typeCounts2.steps.filter((step) => !step.sameType).map(stepKey);
    const shown = printedSteps.flatMap((cell) => (cell?.kind === "counted" ? [stepKey(cell.step)] : []));
    expect(misfits).toHaveLength(3);
    expect(shown).toEqual(expect.arrayContaining(misfits));
  });

  test("have a label for every printed cell and a heading for every printed limit, and none left over", () => {
    expect(labelProblems(thresholdBlocks2, thresholdWords2.labels)).toEqual([]);
    expect(headingProblems(thresholdBlocks2, thresholdWords2.headings)).toEqual([]);
  });

  test("keep the reason of every step that no longer fits its sentence", () => {
    const misfits = printedSteps.filter((cell) => cell?.kind === "counted" && !cell.step.sameType);
    expect(misfits.map((cell) => cell?.kind === "counted" && cell.reason !== undefined)).toEqual([true, true, true]);
  });

  test("hide only reasons that steps.tsv gives", () => {
    expect(sizeOnlyProblems(typeCounts2, thresholdWords2)).toEqual([]);
  });

  test("link steps.tsv and limits.tsv once, at the end of the last theme", () => {
    expect(thresholdBlocks2.map((block) => block.evidence !== undefined)).toEqual(
      thresholdBlocks2.map((_, at) => at === thresholdBlocks2.length - 1),
    );
  });

  test("close each theme with text that names the struck steps limits.tsv holds", () => {
    expect(closingProblems(typeCounts2, positionTypes2, positionTypeLayout2, thresholdWords2)).toEqual([]);
  });
});

describe("the intro's sets", () => {
  test("gives the label-depth paper's count as that paper's evidence states it", () => {
    const summary = evidenceReader(evidenceRoot("label-depth-by-position"))({ set: "relabel", file: "summary.txt" });
    expect(summary?.toString("utf8")).toContain(`kept ${labelDepthPositions}`);
  });

  test("gives the share of extra games that section 7 gives", () => {
    expect(JSON.stringify(thresholds2.blocks)).toContain("About 10% of the games were extra ones");
    expect(JSON.stringify(stoneUses?.blocks)).toContain("about 10% of the games were extra ones");
  });
});

describe("the endgame share in the intro", () => {
  test("adds the two types that cover phase 0 to 8", () => {
    expect(endgameTypes.map((name) => listedType(positionTypes2, name)?.rule.text)).toEqual(["Phase 0.", "Phase 1-8."]);
  });

  test("is their positions over the total, as types.tsv gives them", () => {
    const count = (name: string) => typeCounts2.types.find((type) => type.type === name)?.positions ?? 0;
    const endgames = count("phase-pawn-ending") + count("phase-endgame");
    expect(endgameShare).toBe(percentOf(endgames, typeCounts2.run.positions));
  });
});

describe("the position types 2.0.0 pair table", () => {
  test("links 14 pairs of listed types, each once", () => {
    expect(linkedPairs2).toHaveLength(14);
    expect(linkProblems(positionTypes2, linkedPairs2)).toEqual([]);
  });

  test("has none of the 14 linked pairs reaching 50%, as the text says", () => {
    expect(linkedReaching(typeCounts2, linkedPairs2)).toEqual([]);
  });

  test("considers the 378 pairs of the 28 types above the floor, and finds one that reaches 50%", () => {
    expect(pairsBlock2.considered).toBe(378);
    expect(pairsBlock2.reaching.map((pair) => [pair.a, pair.b])).toEqual([["edge-few-pawns", "extra-piece-ending"]]);
  });
});
