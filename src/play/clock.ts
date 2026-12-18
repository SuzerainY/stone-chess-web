import type { ByColor, Color } from "chessops/types";
import { opposite } from "chessops/util";

import type { TimedControl } from "./time-control";

export type Clock = {
  readonly control: TimedControl;
  readonly remaining: ByColor<number>;
  readonly running: Color | undefined;
  readonly since: number;
  readonly paused: boolean;
};

const freePlies = 2;

export function startClock(control: TimedControl, now: number): Clock {
  const remaining = { white: control.initialMs, black: control.initialMs };
  return { control, remaining, running: undefined, since: now, paused: false };
}

function elapsed(clock: Clock, now: number): number {
  return clock.running === undefined || clock.paused ? 0 : now - clock.since;
}

export function remainingMs(clock: Clock, color: Color, now: number): number {
  return clock.remaining[color] - (color === clock.running ? elapsed(clock, now) : 0);
}

export function readClock(clock: Clock, now: number): ByColor<number> {
  return { white: remainingMs(clock, "white", now), black: remainingMs(clock, "black", now) };
}

function charged(clock: Clock, now: number): Clock {
  return { ...clock, remaining: readClock(clock, now), since: now };
}

function runningAfter(pliesPlayed: number, toMove: Color): Color | undefined {
  return pliesPlayed < freePlies ? undefined : toMove;
}

export function pressClock(clock: Clock, mover: Color, now: number, pliesPlayed: number): Clock {
  const after = charged(clock, now);
  const increment = clock.running === undefined ? 0 : clock.control.incrementMs;
  const remaining = { ...after.remaining, [mover]: after.remaining[mover] + increment };
  return { ...after, remaining, running: runningAfter(pliesPlayed, opposite(mover)) };
}

export function handOver(clock: Clock, toMove: Color, now: number, pliesPlayed: number): Clock {
  return { ...charged(clock, now), running: runningAfter(pliesPlayed, toMove) };
}

export function stopClock(clock: Clock, now: number): Clock {
  return { ...charged(clock, now), running: undefined };
}

export function pauseClock(clock: Clock, now: number): Clock {
  return { ...charged(clock, now), paused: true };
}

export function resumeClock(clock: Clock, now: number): Clock {
  return { ...clock, since: now, paused: false };
}

export function flaggedSide(clock: Clock, now: number): Color | undefined {
  return clock.running !== undefined && remainingMs(clock, clock.running, now) <= 0 ? clock.running : undefined;
}
