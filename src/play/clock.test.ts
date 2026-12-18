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

describe("clock", () => {
  test("does not run before White's first move", () => {
    const clock = startClock(threePlusTwo, 0);
    expect(times(clock, 60_000)).toEqual({ white: 180_000, black: 180_000 });
  });

  test("starts Black's time with White's first move, adding no increment for it", () => {
    const clock = pressClock(startClock(threePlusTwo, 0), "white", 5_000);
    expect(times(clock, 8_000)).toEqual({ white: 180_000, black: 177_000 });
  });

  test("charges the mover for the move's time and then adds the increment", () => {
    const afterWhite = pressClock(startClock(threePlusTwo, 0), "white", 0);
    const afterBlack = pressClock(afterWhite, "black", 10_000);
    expect(times(afterBlack, 10_000)).toEqual({ white: 180_000, black: 172_000 });
    const afterWhiteAgain = pressClock(afterBlack, "white", 13_000);
    expect(times(afterWhiteAgain, 13_000)).toEqual({ white: 179_000, black: 172_000 });
  });

  test("stops both sides' time while the tab is hidden", () => {
    const running = pressClock(startClock(threePlusTwo, 0), "white", 0);
    const paused = pauseClock(running, 4_000);
    expect(times(paused, 60_000)).toEqual({ white: 180_000, black: 176_000 });
    const resumed = resumeClock(paused, 60_000);
    expect(times(resumed, 61_000)).toEqual({ white: 180_000, black: 175_000 });
  });

  test("charges no time for a move made while paused", () => {
    const paused = pauseClock(pressClock(startClock(threePlusTwo, 0), "white", 0), 1_000);
    const moved = pressClock(paused, "black", 30_000);
    expect(times(moved, 40_000)).toEqual({ white: 180_000, black: 181_000 });
  });

  test("hands the turn back after a takeback without an increment", () => {
    const blackToMove = pressClock(startClock(threePlusTwo, 0), "white", 0);
    const back = handOver(blackToMove, "white", 2_000);
    expect(times(back, 5_000)).toEqual({ white: 177_000, black: 178_000 });
  });

  test("keeps the clock idle when a takeback returns to before White's first move", () => {
    const back = handOver(startClock(threePlusTwo, 0), "white", 2_000);
    expect(times(back, 50_000)).toEqual({ white: 180_000, black: 180_000 });
  });

  test("freezes both times when the game ends", () => {
    const stopped = stopClock(pressClock(startClock(threePlusTwo, 0), "white", 0), 9_000);
    expect(times(stopped, 100_000)).toEqual({ white: 180_000, black: 171_000 });
  });

  test("flags the side to move once its time reaches zero, and only then", () => {
    const blackToMove = pressClock(startClock(threePlusTwo, 0), "white", 0);
    expect(flaggedSide(blackToMove, 179_999)).toBeUndefined();
    expect(flaggedSide(blackToMove, 180_000)).toBe("black");
    expect(flaggedSide(startClock(threePlusTwo, 0), 10_000_000)).toBeUndefined();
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
