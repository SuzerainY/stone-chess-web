import { describe, expect, test } from "vitest";

import { positionTypeLayout2 } from "@/content/papers/position-types-layout";
import { positionTypes2 } from "@/content/papers/position-types-list";

import {
  closingProblems,
  crosses,
  headingProblems,
  groupSteps,
  labelProblems,
  noteProblems,
  limitKey,
  printed,
  printedKeys,
  printedTypes,
  ratio,
  stepKey,
  sizeOnlyProblems,
  stripProblems,
  themeOf,
  thresholdsBlock,
  type ThresholdWords,
} from "./thresholds";
import type { FixedLimit, StepCount, TypeCounts } from "./type-counts";

const total = 1000;

function step(type: string, clause: string, now: string, to: string, looser: boolean, stepped: number, sameType = true) {
  const published = 100;
  return {
    step: 0,
    type,
    clause,
    now,
    to,
    looser,
    sameType,
    published,
    stepped,
    total,
    publishedShare: published / total,
    steppedShare: stepped / total,
    reason: "One pawn.",
  } satisfies StepCount;
}

function fixed(type: string, clause: string, now: string, to: string, status: FixedLimit["status"]): FixedLimit {
  return { type, clause, now, to, direction: to === "none" ? "none" : "looser", status, reason: "Another type." };
}

const shield = "at most one own pawn stands on its relative 2nd or 3rd rank";
const attackers = "at least two attackers";
const phase = "Phase 17 or more";

const steps: readonly StepCount[] = [
  step("phase-endgame", "Phase 1-8.", "8 | 9", "edge at 7 | 8", false, 90),
  step("phase-late-middlegame", "Phase 9-16.", "8 | 9", "edge at 7 | 8", true, 160),
  step("phase-endgame", "Phase 1-8.", "8 | 9", "edge at 9 | 10", true, 110),
  step("phase-late-middlegame", "Phase 9-16.", "8 | 9", "edge at 9 | 10", false, 95),
  step("kings-uncastled", phase, "17", "16", true, 120),
  step("kings-uncastled", phase, "17", "18", false, 80),
  step("thin-shield", shield, "1", "2", true, 120, false),
  step("thin-shield", shield, "1", "0", false, 90),
  step("thin-shield", attackers, "2", "3", false, 60),
];

const limits: readonly FixedLimit[] = [
  fixed("thin-shield", attackers, "2", "1", "struck"),
  fixed("kings-opposite-wings", "Each king on its first two ranks", "2 ranks", "3 ranks", "struck"),
  fixed("king-in-center", "the king is on the d- or e-file", "d, e", "none", "not moved"),
];

const counts: TypeCounts = {
  run: { list: "2.0.0", fingerprint: "", games: "", selection: "", commit: "", program: "", positions: total },
  types: [],
  steps,
  pairs: [],
  limits,
};

const words: ThresholdWords = {
  labels: {},
  headings: {},
  closing: { kings: { text: ["Struck."], struck: { "thin-shield": 1, "kings-opposite-wings": 1 } } },
  sizeOnly: ["One pawn."],
  notes: {},
  unsaid: [],
};

const input = {
  counts,
  list: positionTypes2,
  layout: positionTypeLayout2,
  words,
};

describe("the 1.5 rule", () => {
  test.each([
    [150, true],
    [149, false],
    [67, false],
    [66, true],
    [100, false],
  ])("prints a step of 100 published positions that names %i: %s", (stepped, shown) => {
    expect(crosses(step("outpost", "c", "1", "2", stepped > 100, stepped))).toBe(shown);
  });

  test("holds at exactly two thirds", () => {
    expect(crosses({ ...step("outpost", "c", "1", "0", false, 2), published: 3 })).toBe(true);
  });

  test("always prints a limit with a step that no longer fits the sentence, whatever its count", () => {
    expect(printed([step("thin-shield", shield, "1", "2", true, 101, false)])).toBe(true);
    expect(printed([step("thin-shield", shield, "1", "0", false, 99)])).toBe(false);
  });

  test("gives the ratio to the published count, and none when nothing was published", () => {
    expect(ratio(step("outpost", "c", "1", "2", true, 140))).toBe(1.4);
    expect(ratio({ ...step("outpost", "c", "1", "2", true, 5), published: 0 })).toBeUndefined();
  });
});

describe("groupSteps", () => {
  test("keys a step by its type, clause, published value and the value it moves to", () => {
    expect(stepKey(step("thin-shield", shield, "1", "0", false, 90))).toBe(`thin-shield | ${shield} | 1 | 0`);
    expect(limitKey(step("thin-shield", shield, "1", "0", false, 90))).toBe(`thin-shield | ${shield} | 1`);
  });

  test("tells apart the two edges of men-6-7 that both move to 6 | 7", () => {
    const up = step("men-6-7", "6 or 7 men", "5 | 6", "edge at 6 | 7", false, 90);
    const down = step("men-6-7", "6 or 7 men", "7 | 8", "edge at 6 | 7", false, 90);
    expect(stepKey(up)).not.toBe(stepKey(down));
  });

  test("puts a phase edge's four rows in one group, and each other limit's steps in their own", () => {
    expect([...groupSteps(positionTypes2, steps).values()].map((group) => group.length)).toEqual([4, 2, 2, 1]);
  });

  test("reports two cells on one side of a limit, and an edge that is not two types moved both ways", () => {
    const twice = [...steps, step("thin-shield", shield, "1", "3", true, 130)];
    const [, ...oneEdgeRowMissing] = steps;
    expect(stripProblems(positionTypes2, { ...counts, steps: twice })).toEqual([
      `thin-shield | ${shield} | 1 has two cells for thin-shield looser`,
    ]);
    expect(stripProblems(positionTypes2, { ...counts, steps: oneEdgeRowMissing })).toEqual([
      "edge | phase | 8 | 9 is not two types moved both ways",
    ]);
  });

  test("reports a struck step on the side of a counted step", () => {
    const clash = [...limits, fixed("thin-shield", shield, "1", "2", "struck")];
    expect(stripProblems(positionTypes2, { ...counts, limits: clash })).toEqual([
      `thin-shield | ${shield} | 1 has two cells for thin-shield looser`,
    ]);
  });
});

describe("thresholdsBlock", () => {
  const context = thresholdsBlock(input, "context");
  const kings = thresholdsBlock(input, "kings");

  test("prints a phase edge once, under Context, with a strip for each of its two types", () => {
    expect(context.groups.map((group) => group.kind === "edge" && group.strips.map((strip) => strip.type))).toEqual([
      ["phase-endgame", "phase-late-middlegame"],
    ]);
  });

  test("prints only the limits a step moves by the factor or out of the sentence, and counts the rest", () => {
    expect(kings.groups.map((group) => group.kind === "limit" && group.strip.clause)).toEqual([shield, attackers]);
    expect(kings.quiet).toBe(1);
    expect(kings.notMoved).toBe(1);
    expect(kings.closing).toEqual(["Struck."]);
  });

  test("puts a struck step beside the counted step of its limit, on its own side", () => {
    const group = kings.groups[1];
    const strip = group?.kind === "limit" ? group.strip : undefined;
    expect(strip?.tighter?.kind).toBe("counted");
    expect(strip?.looser).toMatchObject({ kind: "fixed", limit: { to: "1", status: "struck" } });
  });

  test("hides a reason that only gives the step's size, and keeps one that says more", () => {
    const first = kings.groups[0];
    const strip = first?.kind === "limit" ? first.strip : undefined;
    const reasons = [strip?.tighter, strip?.looser].map((cell) => (cell?.kind === "counted" ? cell.reason : "fixed"));
    expect(reasons).toEqual([undefined, undefined]);
    const plain = thresholdsBlock({ ...input, words: { ...words, sizeOnly: [] } }, "kings").groups[0];
    expect(plain?.kind === "limit" && plain.strip.tighter?.kind === "counted" && plain.strip.tighter.reason).toBe("One pawn.");
  });

  test("prints the page's note for a cell in place of the step's reason", () => {
    const noted = { ...words, notes: { [`thin-shield | ${shield} | 1 | 0`]: "No shield pawn at all." } };
    const group = thresholdsBlock({ ...input, words: noted }, "kings").groups[0];
    const strip = group?.kind === "limit" ? group.strip : undefined;
    const reasons = [strip?.tighter, strip?.looser].map((cell) => (cell?.kind === "counted" ? cell.reason : "fixed"));
    expect(reasons).toEqual(["No shield pawn at all.", undefined]);
  });

  test("prints no reason for a cell the page leaves unsaid", () => {
    const attackerStep = `thin-shield | ${attackers} | 2 | 3`;
    const group = thresholdsBlock({ ...input, words: { ...words, sizeOnly: [], unsaid: [attackerStep] } }, "kings").groups[1];
    const cell = group?.kind === "limit" ? group.strip.tighter : undefined;
    expect(cell?.kind === "counted" ? [stepKey(cell.step), cell.reason] : []).toEqual([attackerStep, undefined]);
  });

  test("reports a note or an unsaid cell that is not printed, and a cell both noted and unsaid", () => {
    const blocks = [thresholdsBlock(input, "kings")];
    const printedStep = `thin-shield | ${shield} | 1 | 0`;
    const hiddenStep = `kings-uncastled | ${phase} | 17 | 16`;
    const noted = { ...words, notes: { [printedStep]: "Printed.", [hiddenStep]: "Not printed." }, unsaid: [printedStep] };
    expect(noteProblems(blocks, noted)).toEqual([
      `the note for cell ${hiddenStep} is not printed`,
      `cell ${printedStep} has a note and is unsaid`,
    ]);
  });

  test("reports a size-only reason that no step gives", () => {
    expect(sizeOnlyProblems(counts, { ...words, sizeOnly: ["One pawn.", "Two pawns."] })).toEqual([
      'no step gives the reason "Two pawns."',
    ]);
  });

  test("names each printed type with the theme it is printed in", () => {
    expect([...printedTypes([context, kings])]).toEqual([
      ["phase-endgame", "context"],
      ["phase-late-middlegame", "context"],
      ["thin-shield", "kings"],
    ]);
  });

  test("puts context types under Context and others under their theme's bits", () => {
    expect(themeOf(positionTypes2, positionTypeLayout2, "men-2-5")).toBe("context");
    expect(themeOf(positionTypes2, positionTypeLayout2, "outpost")).toBe("pieces");
    expect(themeOf(positionTypes2, positionTypeLayout2, "knight-outpost")).toBeUndefined();
  });
});

describe("labelProblems", () => {
  const blocks = [thresholdsBlock(input, "context"), thresholdsBlock(input, "kings")];
  const keys = printedKeys(blocks);

  test("needs a label for every printed cell, published and stepped, struck ones included", () => {
    expect(keys).toContain(`thin-shield | ${attackers} | 2 | 1`);
    expect(keys).toContain(`phase-endgame | Phase 1-8. | 8 | 9`);
    expect(keys).not.toContain(`kings-uncastled | ${phase} | 17 | 16`);
    expect(labelProblems(blocks, Object.fromEntries(keys.map((key) => [key, "label"])))).toEqual([]);
  });

  test("reports a printed cell with no label, and a label left over", () => {
    const [missing, ...rest] = keys;
    const labels = Object.fromEntries([...rest.map((key) => [key, "label"]), ["outpost | c | 9", "left over"]]);
    expect(labelProblems(blocks, labels)).toEqual([
      `the printed cell ${missing} has no words`,
      "the words for cell outpost | c | 9 are not printed",
    ]);
  });
});

describe("headingProblems", () => {
  const blocks = [thresholdsBlock(input, "kings")];

  test("needs a heading for every printed limit, and none left over", () => {
    expect(headingProblems(blocks, { [`thin-shield | ${shield} | 1`]: "Shield pawns", "outpost | c | 1": "Left over" })).toEqual([
      `the printed limit thin-shield | ${attackers} | 2 has no words`,
      "the words for limit outpost | c | 1 are not printed",
    ]);
  });

  test("puts a limit's heading on its strip", () => {
    const block = thresholdsBlock({ ...input, words: { ...words, headings: { [`thin-shield | ${shield} | 1`]: "Shield pawns" } } }, "kings");
    const group = block.groups[0];
    expect(group?.kind === "limit" && group.strip.heading).toBe("Shield pawns");
  });
});

describe("closingProblems", () => {
  test("passes when each theme's text names the struck steps limits.tsv has", () => {
    expect(closingProblems(counts, positionTypes2, positionTypeLayout2, words)).toEqual([]);
  });

  test("reports a theme whose text names a different number of struck steps", () => {
    const wrong = { ...words, closing: { kings: { text: [], struck: { "thin-shield": 2 } } } };
    expect(closingProblems(counts, positionTypes2, positionTypeLayout2, wrong)).toEqual([
      "kings: the text says 2 struck on thin-shield, limits.tsv has 1",
      "kings: the text says 0 struck on kings-opposite-wings, limits.tsv has 1",
    ]);
  });
});
