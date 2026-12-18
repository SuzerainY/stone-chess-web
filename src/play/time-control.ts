export type ControlId = "3+2" | "5+3" | "10+5" | "15+10" | "unlimited";

export type TimedControl = { readonly initialMs: number; readonly incrementMs: number };

const minuteMs = 60_000;
const secondMs = 1_000;

function timed(minutes: number, incrementSeconds: number): TimedControl {
  return { initialMs: minutes * minuteMs, incrementMs: incrementSeconds * secondMs };
}

export const controls: Readonly<Record<ControlId, TimedControl | undefined>> = {
  "3+2": timed(3, 2),
  "5+3": timed(5, 3),
  "10+5": timed(10, 5),
  "15+10": timed(15, 10),
  unlimited: undefined,
};

export const controlOrder: readonly ControlId[] = ["3+2", "5+3", "10+5", "15+10", "unlimited"];

export const defaultControl: ControlId = "5+3";

export const unlimitedMoveMs = 3_000;

export function pgnTimeControl(control: TimedControl | undefined): string {
  return control === undefined ? "-" : `${control.initialMs / secondMs}+${control.incrementMs / secondMs}`;
}
