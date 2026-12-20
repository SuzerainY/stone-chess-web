import type { Chess } from "chessops/chess";
import { makeFen } from "chessops/fen";
import type { Color } from "chessops/types";

import type { Score } from "@/engine/score";
import { parseStartPosition } from "@/game/start";
import { materialOnBoard } from "@/play/draw-offer";
import { gamePly } from "@/play/opening-variety";

import { depthProblem } from "./depth";
import type { Phase } from "./positions";

export type SampledPhase = Extract<Phase, "middlegame" | "ending">;

export type Candidate = {
  readonly fen: string;
  readonly phase: SampledPhase;
  readonly side: Color;
};

export type Sampled = Candidate & { readonly band: number; readonly cp: number };

export type ScoreFen = (fen: string) => Promise<Score | undefined>;

export type Scorers = { readonly reference: ScoreFen; readonly band: ScoreFen };

export type Sample = { readonly chosen: readonly Sampled[]; readonly referenceScored: number; readonly bandScored: number };

export const sampledPhases: readonly SampledPhase[] = ["middlegame", "ending"];

export const endingMaxWeight = 8;

export const middlegameFirstPly = 24;

export const bandBelowCp: readonly number[] = [60, 150, 281];

export const positionsPerCell = 5;

export const referenceLimitCp = 250;

const sides: readonly Color[] = ["white", "black"];

const fenFields = 6;

export function sampledPhase(position: Chess): SampledPhase | undefined {
  if (materialOnBoard(position.board) <= endingMaxWeight) {
    return "ending";
  }
  return gamePly(position) >= middlegameFirstPly ? "middlegame" : undefined;
}

export function bandOf(score: Score): number | undefined {
  if (score.kind === "mate") {
    return undefined;
  }
  const band = bandBelowCp.findIndex((bound) => Math.abs(score.cp) < bound);
  return band < 0 ? undefined : band;
}

export function withinReferenceLimit(score: Score | undefined): boolean {
  return score?.kind === "cp" && Math.abs(score.cp) <= referenceLimitCp;
}

export function candidateFrom(line: string): Candidate | undefined {
  const parsed = parseStartPosition(line.trim().split(/\s+/).slice(0, fenFields).join(" "));
  if (parsed.kind === "error" || depthProblem(parsed.position) !== undefined) {
    return undefined;
  }
  const phase = sampledPhase(parsed.position);
  if (phase === undefined) {
    return undefined;
  }
  const position = parsed.position.clone();
  position.halfmoves = 0;
  return { fen: makeFen(position.toSetup()), phase, side: position.turn };
}

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.item);
}

function cellKey(phase: SampledPhase, side: Color, band: number): string {
  return `${phase} ${side} ${band}`;
}

function cellOrder(entry: Sampled): number {
  return (sampledPhases.indexOf(entry.phase) * bandBelowCp.length + entry.band) * sides.length + sides.indexOf(entry.side);
}

export async function samplePositions(
  lines: readonly string[],
  random: () => number,
  scorers: Scorers,
): Promise<Sample> {
  const filled = new Map<string, number>();
  const wanted = sampledPhases.length * sides.length * bandBelowCp.length * positionsPerCell;
  const isFull = (phase: SampledPhase, side: Color, band: number) =>
    (filled.get(cellKey(phase, side, band)) ?? 0) >= positionsPerCell;
  const chosen: Sampled[] = [];
  let referenceScored = 0;
  let bandScored = 0;
  for (const line of shuffled(lines, random)) {
    if (chosen.length === wanted) {
      break;
    }
    const candidate = candidateFrom(line);
    if (candidate === undefined) {
      continue;
    }
    if (bandBelowCp.every((_bound, band) => isFull(candidate.phase, candidate.side, band))) {
      continue;
    }
    referenceScored += 1;
    if (!withinReferenceLimit(await scorers.reference(candidate.fen))) {
      continue;
    }
    const result = await scorers.band(candidate.fen);
    bandScored += 1;
    const band = result === undefined ? undefined : bandOf(result);
    if (result?.kind !== "cp" || band === undefined || isFull(candidate.phase, candidate.side, band)) {
      continue;
    }
    const key = cellKey(candidate.phase, candidate.side, band);
    filled.set(key, (filled.get(key) ?? 0) + 1);
    chosen.push({ ...candidate, band, cp: result.cp });
  }
  return { chosen: [...chosen].sort((a, b) => cellOrder(a) - cellOrder(b)), referenceScored, bandScored };
}

function bandName(band: number): string {
  const low = bandBelowCp[band - 1] ?? 0;
  const high = (bandBelowCp[band] ?? 0) - 1;
  return `|score| ${low}-${high} cp`;
}

export function formatSample(chosen: readonly Sampled[]): readonly string[] {
  return chosen.flatMap((entry, index) => {
    const previous = chosen[index - 1];
    const heading =
      previous?.phase === entry.phase && previous.band === entry.band ? [] : [`# ${entry.phase}, ${bandName(entry.band)}`];
    return [...heading, `${entry.phase} fen ${entry.fen}`];
  });
}
