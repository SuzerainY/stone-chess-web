import { describe, expect, test } from "vitest";

import {
  closingProblems,
  headingProblems,
  labelProblems,
  noteProblems,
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
  isPhaseStep,
  labelDepthPositions,
  linkedPairs2,
  neverTogether2,
  pairsBlock2,
  stepFactor,
  thresholdBlocks2,
  thresholds2,
  thresholdWords2,
  typeCounts2,
  widestPhaseFactor,
} from "./position-types-counts";
import { positionTypeLayout2 } from "./position-types-layout";
import { positionTypes2 } from "./position-types-list";

const overlaps = thresholds2.subsections?.find((section) => section.id === "overlaps");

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

  test("print every page note on a printed cell", () => {
    expect(noteProblems(thresholdBlocks2, thresholdWords2.notes)).toEqual([]);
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

describe("the intro's sentence on how much a limit matters", () => {
  const widest = (types: readonly (readonly [string, string])[]) =>
    types.map(([type, clause]) =>
      Math.max(...typeCounts2.steps.filter((step) => step.type === type && step.clause === clause).map(stepFactor)),
    );

  test("gives the largest factor, either way, over every phase step", () => {
    expect(typeCounts2.steps.filter(isPhaseStep)).toHaveLength(22);
    expect(widestPhaseFactor.toPrecision(3)).toBe("1.36");
    const said = thresholds2.blocks.flatMap((block) => (block.kind === "paragraph" ? [block.text.join("")] : []));
    expect(said.join(" ")).toContain("by a factor of at most 1.36.");
  });

  test("has a step of a factor of 2 or more on a limit of men, pawns, attackers, legal moves and checks", () => {
    const limits = [
      ["men-2-5", "At most 5 men, kings included."],
      ["edge-few-pawns", "the stronger side has at most one pawn"],
      ["thin-shield", "at least two of the other side's knights, bishops, rooks and queens each attack a square next to the king"],
      ["few-moves", "12 legal moves or fewer"],
      ["safe-checks", "at least 3 legal moves that give check and land on a square the opponent does not attack"],
    ] as const;
    expect(widest(limits).every((found) => found >= 2)).toBe(true);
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

  test("names as never together only pairs that pairs.tsv counts 0 times", () => {
    const family = (name: string) => positionTypes2.types.filter((type) => type.family === name).map((type) => type.name);
    const within = (names: readonly string[]) => names.flatMap((a, at) => names.slice(at + 1).map((b) => [a, b] as const));
    const [imbalances, endings] = neverTogether2.families.map(family);
    const named = [...neverTogether2.pairs, ...within(imbalances ?? []), ...within(endings ?? [])];
    const count = ([a, b]: readonly [string, string]) =>
      typeCounts2.pairs.find((pair) => (pair.a === a && pair.b === b) || (pair.a === b && pair.b === a))?.withBoth;
    expect([imbalances?.length, endings?.length]).toEqual([5, 4]);
    expect(named).toHaveLength(6 + 10 + 6);
    expect(named.map(count)).toEqual(named.map(() => 0));
  });

  test("names each never-together pair in the text", () => {
    const words = JSON.stringify(overlaps?.blocks);
    const names = neverTogether2.pairs.flat();
    expect(names.filter((name) => !words.includes(name))).toEqual([]);
    expect(words).toContain("any two of the imbalances, and any two of the four endings");
  });
});
