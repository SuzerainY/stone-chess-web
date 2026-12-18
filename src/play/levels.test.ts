import { describe, expect, test } from "vitest";

import { byLevel, defaultLevel, levelOrder, levelStrengths } from "./levels";

describe("levels", () => {
  test("lists every level once, weakest first", () => {
    expect([...levelOrder].sort()).toEqual(Object.keys(byLevel(() => true)).sort());
    expect(new Set(levelOrder).size).toBe(levelOrder.length);
  });

  test("give each stronger level a higher node limit, ending at full strength with none", () => {
    const limits = levelOrder.map((level) => {
      const strength = levelStrengths[level];
      return strength.kind === "nodeLimit" ? strength.nodes : Infinity;
    });
    expect(limits).toEqual([...limits].sort((a, b) => a - b));
    expect(new Set(limits).size).toBe(limits.length);
    expect(levelStrengths[levelOrder[levelOrder.length - 1] ?? defaultLevel]).toEqual({ kind: "full" });
  });

  test("keep Strong club in the 20k to 50k nodes murphy proposed", () => {
    const strength = levelStrengths.strongClub;
    expect(strength.kind === "nodeLimit" && strength.nodes >= 20_000 && strength.nodes <= 50_000).toBe(true);
  });

  test("start new visitors on a level that exists", () => {
    expect(levelOrder).toContain(defaultLevel);
  });
});
