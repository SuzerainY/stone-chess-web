import { remainingMs, type Clock } from "./clock";
import type { PlainStrength } from "./levels";
import { unlimitedMoveMs } from "./time-control";

function strengthTokens(strength: PlainStrength): readonly string[] {
  switch (strength.kind) {
    case "nodeLimit":
      return ["nodes", String(strength.nodes)];
    case "full":
      return [];
  }
}

function wholeMs(ms: number): string {
  return String(Math.max(0, Math.floor(ms)));
}

function limitTokens(clock: Clock | undefined, now: number): readonly string[] {
  if (clock === undefined) {
    return ["movetime", String(unlimitedMoveMs)];
  }
  const increment = String(clock.control.incrementMs);
  return [
    "wtime",
    wholeMs(remainingMs(clock, "white", now)),
    "btime",
    wholeMs(remainingMs(clock, "black", now)),
    "winc",
    increment,
    "binc",
    increment,
  ];
}

export function goCommand(strength: PlainStrength, clock: Clock | undefined, now: number): string {
  return ["go", ...limitTokens(clock, now), ...strengthTokens(strength)].join(" ");
}
