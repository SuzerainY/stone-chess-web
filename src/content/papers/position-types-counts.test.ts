import { describe, expect, test } from "vitest";

import { closingProblems, labelProblems, stepKey, stripProblems, type ThresholdGroup } from "@/archive/thresholds";
import { countProblems } from "@/archive/type-counts";
import { linkProblems } from "@/archive/type-pairs";

import {
  fixtureList,
  linkedPairs2,
  pairsBlock2,
  thresholdBlocks2,
  thresholdWords2,
  typeCounts2,
} from "./position-types-counts";
import { positionTypeLayout2 } from "./position-types-layout";
import { positionTypes2 } from "./position-types-list";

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
    expect([positionTypes2.list, fixtureList]).toContain(typeCounts2.run.list);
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

  test("have a label for every printed cell, and none left over", () => {
    expect(labelProblems(thresholdBlocks2, thresholdWords2.labels)).toEqual([]);
  });

  test("close each theme with text that names the struck steps limits.tsv holds", () => {
    expect(closingProblems(typeCounts2, positionTypes2, positionTypeLayout2, thresholdWords2)).toEqual([]);
  });
});

describe("the position types 2.0.0 pair table", () => {
  test("links 14 pairs of listed types, each once", () => {
    expect(linkedPairs2).toHaveLength(14);
    expect(linkProblems(positionTypes2, linkedPairs2)).toEqual([]);
  });

  test("prints at most 20 rows, with no context type", () => {
    const names = new Set(positionTypes2.types.filter((type) => type.context).map((type) => type.name));
    expect(pairsBlock2.rows.length).toBeLessThanOrEqual(20);
    expect(pairsBlock2.rows.filter((row) => names.has(row.pair.a) || names.has(row.pair.b))).toEqual([]);
  });
});
