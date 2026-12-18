import { describe, expect, test } from "vitest";

import { byLevel, defaultLevel, levelOrder, levelStrengths, nodeLimit } from "./levels";

describe("levels", () => {
  test("lists every level once, weakest first", () => {
    expect([...levelOrder].sort()).toEqual(Object.keys(byLevel(() => true)).sort());
    expect(new Set(levelOrder).size).toBe(levelOrder.length);
  });

  test("give each stronger level a higher node limit, ending at full strength with none", () => {
    const limits = levelOrder.map((level) => nodeLimit(levelStrengths[level]) ?? Infinity);
    expect(limits).toEqual([...limits].sort((a, b) => a - b));
    expect(new Set(limits).size).toBe(limits.length);
    expect(levelStrengths[levelOrder[levelOrder.length - 1] ?? defaultLevel]).toEqual({ kind: "full" });
  });

  test("give a node-limited level's limit and none at full strength", () => {
    expect(nodeLimit({ kind: "nodeLimit", nodes: 400 })).toBe(400);
    expect(nodeLimit({ kind: "full" })).toBeUndefined();
  });

  test("start new visitors on a level that exists", () => {
    expect(levelOrder).toContain(defaultLevel);
  });
});
