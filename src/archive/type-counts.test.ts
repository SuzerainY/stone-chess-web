import { describe, expect, test } from "vitest";

import { positionTypes2 } from "@/content/papers/position-types-list";

import {
  type CountFiles,
  countProblems,
  grouped,
  parseRun,
  parseTypeCounts,
  percentOf,
  times,
  type TypeCounts,
} from "./type-counts";

const run = "list 2.0.0\nfingerprint f\ngames g\nselection s\ncommit c\nprogram p\npositions 200\n";
const typesHeader = "bit\ttype\tcontext\tpositions\ttotal\tshare\n";
const stepsHeader =
  "step\ttype\tclause\tnow\tto\tlooser\tsame type\tpublished\tstepped\ttotal\tpublished share\tstepped share\treason\n";
const pairsHeader = "a\tb\twith a\twith b\twith both\ttotal\toverlap\tlift\tone family\n";
const limitsHeader = "type\tclause\tnow\tto\tdirection\tstatus\treason\n";

const files: CountFiles = {
  run,
  types: `${typesHeader}0\tphase-pawn-ending\ttrue\t10\t200\t0.050000\n1\toutpost\tfalse\t40\t200\t0.200000\n`,
  steps: `${stepsHeader}0\toutpost\tdefended by an own pawn\t1\t2\tfalse\ttrue\t40\t25\t200\t0.200000\t0.125000\tOne pawn.\n`,
  pairs: `${pairsHeader}phase-pawn-ending\toutpost\t10\t40\t0\t200\t0.0000\t0.000\tfalse\n`,
  limits: `${limitsHeader}outpost\tdefended by an own pawn\t1\t0\tlooser\tstruck\tAn undefended knight is not an outpost.\n`,
};

const parsed = parseTypeCounts(files);

describe("parseTypeCounts", () => {
  test("reads the program's four files and our limits file into typed rows", () => {
    expect(parsed?.run.positions).toBe(200);
    expect(parsed?.types.map((type) => [type.bit, type.type, type.context, type.positions])).toEqual([
      [0, "phase-pawn-ending", true, 10],
      [1, "outpost", false, 40],
    ]);
    expect(parsed?.steps[0]).toMatchObject({ looser: false, sameType: true, published: 40, stepped: 25, reason: "One pawn." });
    expect(parsed?.pairs[0]).toMatchObject({ a: "phase-pawn-ending", b: "outpost", withBoth: 0, oneFamily: false });
    expect(parsed?.limits[0]).toMatchObject({ direction: "looser", status: "struck", to: "0" });
  });

  test("reads Go's NaN, which the program prints for a pair whose rarer type has no positions", () => {
    const nan = `${pairsHeader}a\tb\t0\t4\t0\t200\tNaN\tNaN\tfalse\n`;
    expect(Number.isNaN(parseTypeCounts({ ...files, pairs: nan })?.pairs[0]?.overlap)).toBe(true);
  });

  test.each([
    ["a header out of order", { types: typesHeader.replace("total\tshare", "share\ttotal") }],
    ["a missing last newline", { steps: files.steps.slice(0, -1) }],
    ["a row with a column too few", { pairs: `${pairsHeader}a\tb\t1\t1\t1\t200\t1.0000\t200.000\n` }],
    ["a count that is not a whole number", { types: `${typesHeader}0\tx\ttrue\t1.5\t200\t0.007500\n` }],
    ["a flag that is not true or false", { steps: files.steps.replace("\tfalse\ttrue\t", "\tno\ttrue\t") }],
    ["a direction we do not know", { limits: files.limits.replace("looser", "sideways") }],
    ["an empty reason", { limits: files.limits.replace("An undefended knight is not an outpost.", "") }],
    ["a run line out of order", { run: run.replace("games g\nselection s", "selection s\ngames g") }],
  ])("rejects %s", (_, change) => {
    expect(parseTypeCounts({ ...files, ...change })).toBeUndefined();
  });

  test("reads a run file only with every key once, in order", () => {
    expect(parseRun(run)?.list).toBe("2.0.0");
    expect(parseRun(`${run}extra 1\n`)).toBeUndefined();
  });
});

const consistent = (counts: TypeCounts) =>
  countProblems(counts, { types: counts.types.map((type) => ({ bit: type.bit, name: type.type, context: type.context })) });

describe("countProblems", () => {
  test("finds nothing wrong in files that agree with each other", () => {
    expect(parsed && consistent(parsed)).toEqual([]);
  });

  test("reports types that are not the list's", () => {
    expect(parsed && countProblems(parsed, positionTypes2)).toEqual([
      "types.tsv does not hold the list's types, bits and context flags in order",
    ]);
  });

  test("reports a total that is not the run's, and a published count that is not the type's", () => {
    const steps = files.steps.replace("\t40\t25\t200\t", "\t41\t25\t199\t");
    const counts = parseTypeCounts({ ...files, steps });
    expect(counts && consistent(counts)).toEqual([
      "a row's total is not the run's positions",
      "step 0 gives outpost a published count types.tsv does not",
    ]);
  });

  test("reports a pair with more positions with both than the rarer type has, or a pair missing", () => {
    const pairs = files.pairs.replace("\t10\t40\t0\t", "\t10\t40\t11\t");
    expect(consistent(parseTypeCounts({ ...files, pairs }) as TypeCounts)).toEqual([
      "the pair phase-pawn-ending and outpost has more positions with both than with the rarer",
    ]);
    expect(consistent(parseTypeCounts({ ...files, pairs: pairsHeader }) as TypeCounts)).toEqual([
      "pairs.tsv does not hold every pair of types once, in bit order",
    ]);
  });

  test("reports a step or a fixed limit on a type that was not counted", () => {
    const limits = files.limits.replace("outpost\t", "knight-outpost\t");
    expect(consistent(parseTypeCounts({ ...files, limits }) as TypeCounts)).toEqual(["knight-outpost is not a counted type"]);
  });
});

describe("count formats", () => {
  test("give a share to three significant figures, however small", () => {
    expect(percentOf(1234, 10_000)).toBe("12.3%");
    expect(percentOf(1, 48_985_510)).toBe("0.00000204%");
    expect(percentOf(0, 10)).toBe("0.00%");
  });

  test("give a ratio to two significant figures, and a count with commas", () => {
    expect(times(1.4)).toBe("×1.4");
    expect(times(2 / 3)).toBe("×0.67");
    expect(times(2)).toBe("×2.0");
    expect(grouped(48_985_510)).toBe("48,985,510");
  });
});
