import { describe, expect, test } from "vitest";

import { analyzeContent } from "./analyze";

describe("the words of /analyze", () => {
  test("say a score aloud", () => {
    const { spokenScore } = analyzeContent;
    expect(spokenScore({ kind: "cp", cp: 30 })).toBe("plus 0.3");
    expect(spokenScore({ kind: "cp", cp: -125 })).toBe("minus 1.3");
    expect(spokenScore({ kind: "cp", cp: -4 })).toBe("level");
    expect(spokenScore({ kind: "mate", moves: 5 })).toBe("White mates in 5");
    expect(spokenScore({ kind: "mate", moves: -1 })).toBe("Black mates in 1");
  });

  test("never call a move best or a side winning", () => {
    expect(JSON.stringify(analyzeContent)).not.toMatch(/best|winning/i);
  });
});
