import type { Color } from "chessops/types";

import type { Score } from "@/engine/score";

const centipawnsPerPoint = 10;
const pointsPerPawn = 10;
const wholePawnsFrom = 10;
const halfFullAtPawns = 4;

function pawns(cp: number): number {
  return (Math.sign(cp) * Math.round(Math.abs(cp) / centipawnsPerPoint)) / pointsPerPawn;
}

function signed(value: number, digits: number): string {
  const size = Math.abs(value).toFixed(digits);
  if (value === 0) {
    return size;
  }
  return value > 0 ? `+${size}` : `-${size}`;
}

export function scoreText(score: Score): string {
  return score.kind === "mate" ? `#${score.moves}` : signed(pawns(score.cp), 1);
}

export function barText(score: Score): string {
  return score.kind === "cp" && Math.abs(pawns(score.cp)) >= wholePawnsFrom
    ? signed(Math.round(pawns(score.cp)), 0)
    : scoreText(score);
}

export function whiteShare(score: Score): number {
  if (score.kind === "mate") {
    return score.moves > 0 ? 100 : 0;
  }
  const value = score.cp / 100;
  return 50 + (50 * value) / (halfFullAtPawns + Math.abs(value));
}

export function sideAhead(score: Score): Color {
  const value = score.kind === "mate" ? score.moves : pawns(score.cp);
  return value < 0 ? "black" : "white";
}

const countUnits = [
  { from: 999_500_000, size: 1e9, suffix: "B" },
  { from: 999_500, size: 1e6, suffix: "M" },
  { from: 1_000, size: 1e3, suffix: "k" },
] as const;

export function countText(count: number): string {
  const unit = countUnits.find(({ from }) => count >= from);
  if (unit === undefined) {
    return String(count);
  }
  const value = count / unit.size;
  return `${value < 9.95 ? value.toFixed(1) : Math.round(value)}${unit.suffix}`;
}
