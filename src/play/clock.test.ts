import { describe, expect, test } from "vitest";

import {
  flaggedSide,
  handOver,
  pauseClock,
  pressClock,
  remainingMs,
  resumeClock,
  startClock,
  stopClock,
} from "./clock";
import { controls, pgnTimeControl } from "./time-control";

const threePlusTwo = { initialMs: 180_000, incrementMs: 2_000 };

function times(clock: ReturnType<typeof startClock>, now: number) {
  return { white: remainingMs(clock, "white", now), black: remainingMs(clock, "black", now) };
}

function afterFirstMoves(at: number) {
  return pressClock(pressClock(startClock(threePlusTwo, 0), "white", 0, 1), "black", at, 2);
}

describe("clock", () => {
  test("does not run until both sides have made their first move", () => {
    const afterWhite = pressClock(startClock(threePlusTwo, 0), "white", 5_000, 1);
    expect(afterWhite.running).toBeUndefined();
    expect(times(afterWhite, 60_000)).toEqual({ white: 180_000, black: 180_000 });
  });

  test("starts White's time with Black's first move, adding no increment for either first move", () => {
    expect(times(afterFirstMoves(10_000), 13_000)).toEqual({ white: 177_000, black: 180_000 });
  });

  test("charges the mover for the move's time and then adds the increment", () => {
    const afterWhite = pressClock(afterFirstMoves(0), "white", 10_000, 3);
    expect(times(afterWhite, 10_000)).toEqual({ white: 172_000, black: 180_000 });
    const afterBlack = pressClock(afterWhite, "black", 13_000, 4);
    expect(times(afterBlack, 13_000)).toEqual({ white: 172_000, black: 179_000 });
  });

  test("stops both sides' time while the tab is hidden", () => {
    const paused = pauseClock(afterFirstMoves(0), 4_000);
    expect(times(paused, 60_000)).toEqual({ white: 176_000, black: 180_000 });
    const resumed = resumeClock(paused, 60_000);
    expect(times(resumed, 61_000)).toEqual({ white: 175_000, black: 180_000 });
  });

  test("charges no time for a move made while paused", () => {
    const paused = pauseClock(afterFirstMoves(0), 1_000);
    const moved = pressClock(paused, "white", 30_000, 3);
    expect(times(moved, 40_000)).toEqual({ white: 181_000, black: 180_000 });
  });

  test("hands the turn back after a takeback without an increment", () => {
    const blackToMove = pressClock(afterFirstMoves(0), "white", 1_000, 3);
    const back = handOver(blackToMove, "white", 3_000, 2);
    expect(times(back, 5_000)).toEqual({ white: 179_000, black: 178_000 });
  });

  test("stops the clock when a takeback returns to before both first moves", () => {
    const back = handOver(afterFirstMoves(0), "white", 2_000, 0);
    expect(back.running).toBeUndefined();
    expect(times(back, 50_000)).toEqual({ white: 178_000, black: 180_000 });
  });

  test("freezes both times when the game ends", () => {
    const stopped = stopClock(afterFirstMoves(0), 9_000);
    expect(times(stopped, 100_000)).toEqual({ white: 171_000, black: 180_000 });
  });

  test("flags the side to move once its time reaches zero, and only then", () => {
    expect(flaggedSide(afterFirstMoves(0), 179_999)).toBeUndefined();
    expect(flaggedSide(afterFirstMoves(0), 180_000)).toBe("white");
    expect(flaggedSide(startClock(threePlusTwo, 0), 10_000_000)).toBeUndefined();
    expect(flaggedSide(pressClock(startClock(threePlusTwo, 0), "white", 0, 1), 10_000_000)).toBeUndefined();
  });
});

describe("time controls", () => {
  test.each([
    ["3+2", "180+2"],
    ["5+3", "300+3"],
    ["10+5", "600+5"],
    ["15+10", "900+10"],
    ["unlimited", "-"],
  ] as const)("writes %s as the PGN TimeControl %s", (id, tag) => {
    expect(pgnTimeControl(controls[id])).toBe(tag);
  });
});
