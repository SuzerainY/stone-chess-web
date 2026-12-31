import { describe, expect, expectTypeOf, test } from "vitest";

import type { PlaySettings } from "./game";
import {
  belowFullLevels,
  byLevel,
  defaultLevel,
  horizonStrengths,
  levelOrder,
  levelStrengths,
  nodeLimit,
  type LevelId,
  type OfferedLevelId,
} from "./levels";

const allLevels: readonly LevelId[] = Object.values(byLevel((level) => level));

function rank(level: LevelId): number {
  return allLevels.indexOf(level);
}

describe("levels", () => {
  test("hold every level once, weakest first", () => {
    expect(allLevels).toEqual(["beginner", "casual", "club", "strongClub", "full"]);
  });

  test("offer a subset of the levels, each once, weakest first", () => {
    expect(levelOrder.every((level) => allLevels.includes(level))).toBe(true);
    expect(new Set(levelOrder).size).toBe(levelOrder.length);
    expect(levelOrder.map(rank)).toEqual(levelOrder.map(rank).sort((a, b) => a - b));
  });

  test("offer every level, Beginner and Casual once calibrated", () => {
    expect(levelOrder).toEqual(allLevels);
  });

  test("list every level below Full strength, weakest first", () => {
    expect(belowFullLevels).toEqual(allLevels.filter((level) => levelStrengths[level].kind !== "full"));
  });

  test("start a game only at an offered level", () => {
    expectTypeOf<PlaySettings["level"]>().toEqualTypeOf<OfferedLevelId>();
    expectTypeOf<OfferedLevelId>().toEqualTypeOf<(typeof levelOrder)[number]>();
  });

  test("play Beginner, Casual and Club through the horizon picker", () => {
    expect(levelStrengths.beginner).toBe(horizonStrengths.beginner);
    expect(levelStrengths.casual).toBe(horizonStrengths.casual);
    expect(levelStrengths.club).toBe(horizonStrengths.club);
  });

  test("give Club its confirmed glance share, picking among the top 4 at temperature 60", () => {
    expect(horizonStrengths.club).toEqual({
      kind: "horizon",
      shares: [
        { horizon: 0, share: 0.06 },
        { horizon: 1, share: 0.94 },
      ],
      topMoves: 4,
      temperatureCp: 60,
    });
  });

  test("give each stronger node-limited level a higher limit, ending at full strength with none", () => {
    const plain = allLevels.filter((level) => levelStrengths[level].kind !== "horizon");
    const limits = plain.map((level) => nodeLimit(levelStrengths[level]) ?? Infinity);
    expect(limits).toEqual([...limits].sort((a, b) => a - b));
    expect(new Set(limits).size).toBe(limits.length);
    expect(levelStrengths[allLevels[allLevels.length - 1] ?? defaultLevel]).toEqual({ kind: "full" });
  });

  test("give a node-limited level's limit, and none to a horizon level or at full strength", () => {
    expect(nodeLimit({ kind: "nodeLimit", nodes: 400 })).toBe(400);
    expect(nodeLimit(horizonStrengths.beginner)).toBeUndefined();
    expect(nodeLimit({ kind: "full" })).toBeUndefined();
  });

  test("start new visitors on a level that is offered", () => {
    expect(levelOrder).toContain(defaultLevel);
  });
});
