import { describe, expect, test } from "vitest";

import { pressClock, startClock } from "./clock";
import { goCommand } from "./search-request";

const threePlusTwo = { initialMs: 180_000, incrementMs: 2_000 };
const fivePlusThree = { initialMs: 300_000, incrementMs: 3_000 };

describe("goCommand", () => {
  test("gives Unlimited about 3 seconds a move", () => {
    expect(goCommand({ kind: "full" }, undefined, 0)).toBe("go movetime 3000");
  });

  test("adds the level's node limit to the move time", () => {
    expect(goCommand({ kind: "nodeLimit", nodes: 2000 }, undefined, 0)).toBe("go movetime 3000 nodes 2000");
  });

  test("sends both clocks and increments in a timed game, as they stand when Stone starts", () => {
    const stoneToMove = pressClock(pressClock(startClock(fivePlusThree, 0), "black", 0, 1), "white", 0, 2);
    expect(goCommand({ kind: "nodeLimit", nodes: 30000 }, stoneToMove, 1_234.6)).toBe(
      "go wtime 300000 btime 298765 winc 3000 binc 3000 nodes 30000",
    );
  });

  test("never sends a negative clock", () => {
    const late = pressClock(pressClock(startClock(threePlusTwo, 0), "black", 0, 1), "white", 0, 2);
    expect(goCommand({ kind: "full" }, late, 200_000)).toBe("go wtime 180000 btime 0 winc 2000 binc 2000");
  });
});
