import { makeFen } from "chessops/fen";

import { whiteView, type Score } from "@/engine/score";

import { phases, type Phase, type SetPosition } from "./positions";
import { finalScore, type UciEngine } from "./stone-process";

export type ScoredPosition = {
  readonly line: number;
  readonly phase: Phase;
  readonly reference: Score | undefined;
  readonly candidate: Score | undefined;
};

export type Pair = { readonly candidate: number; readonly reference: number };

export type Judgement =
  | { readonly fate: "kept"; readonly pair: Pair }
  | { readonly fate: "unscored" | "mate" | "beyond" };

export type FitName = Phase | "all";

export type Fit = {
  readonly positions: number;
  readonly unscored: number;
  readonly mates: number;
  readonly beyond: number;
  readonly pairs: readonly Pair[];
  readonly slope: number | undefined;
};

export type Fits = Readonly<Record<FitName, Fit>>;

export type ScaleVerdict =
  | { readonly kind: "pass"; readonly cpScale: number }
  | { readonly kind: "diverged"; readonly opening: number; readonly ending: number }
  | { readonly kind: "invalid"; readonly reasons: readonly string[] };

export const scaleNodes = 50_000;

export const scaleWindowCp = 300;

export const fewestKeptPerPhase = 20;

export const slopeRatioLimit = 1.25;

export const unscoredShareLimit = 0.01;

export const fitNames: readonly FitName[] = [...phases, "all"];

export function scaleCommand(position: SetPosition): string {
  return `position fen ${makeFen({ ...position.position.toSetup(), halfmoves: 0 })}`;
}

export async function measureScore(engine: UciEngine, position: SetPosition): Promise<Score | undefined> {
  await engine.newGame();
  const search = await engine.search(scaleCommand(position), `go nodes ${scaleNodes}`);
  const score = finalScore(search.info);
  return score === undefined ? undefined : whiteView(score, position.position.turn);
}

export async function scorePositions(
  reference: UciEngine,
  candidate: UciEngine,
  positions: readonly SetPosition[],
): Promise<readonly ScoredPosition[]> {
  const rows: ScoredPosition[] = [];
  for (const position of positions) {
    rows.push({
      line: position.line,
      phase: position.phase,
      reference: await measureScore(reference, position),
      candidate: await measureScore(candidate, position),
    });
  }
  return rows;
}

export function judge(reference: Score | undefined, candidate: Score | undefined): Judgement {
  if (reference === undefined || candidate === undefined) {
    return { fate: "unscored" };
  }
  if (reference.kind === "mate" || candidate.kind === "mate") {
    return { fate: "mate" };
  }
  const inside = Math.abs(reference.cp) <= scaleWindowCp && Math.abs(candidate.cp) <= scaleWindowCp;
  return inside ? { fate: "kept", pair: { candidate: candidate.cp, reference: reference.cp } } : { fate: "beyond" };
}

export function slopeThroughOrigin(pairs: readonly Pair[]): number | undefined {
  const squares = pairs.reduce((sum, pair) => sum + pair.candidate * pair.candidate, 0);
  const products = pairs.reduce((sum, pair) => sum + pair.candidate * pair.reference, 0);
  return squares === 0 ? undefined : products / squares;
}

function fitOf(rows: readonly ScoredPosition[]): Fit {
  const judgements = rows.map((row) => judge(row.reference, row.candidate));
  const pairs = judgements.flatMap((judgement) => (judgement.fate === "kept" ? [judgement.pair] : []));
  const count = (fate: Judgement["fate"]) => judgements.filter((judgement) => judgement.fate === fate).length;
  return {
    positions: rows.length,
    unscored: count("unscored"),
    mates: count("mate"),
    beyond: count("beyond"),
    pairs,
    slope: slopeThroughOrigin(pairs),
  };
}

export function scaleFits(rows: readonly ScoredPosition[]): Fits {
  const byPhase = (phase: Phase) => fitOf(rows.filter((row) => row.phase === phase));
  return {
    opening: byPhase("opening"),
    middlegame: byPhase("middlegame"),
    ending: byPhase("ending"),
    all: fitOf(rows),
  };
}

export function slopesAgree(first: number, second: number): boolean {
  return Math.max(first, second) <= slopeRatioLimit * Math.min(first, second);
}

function shortPhaseText(phase: Phase, fit: Fit): string {
  return `${phase} keeps ${fit.pairs.length} of ${fit.positions}, fewer than ${fewestKeptPerPhase}`;
}

function invalidReasons(fits: Fits): readonly string[] {
  const short = phases
    .filter((phase) => fits[phase].pairs.length < fewestKeptPerPhase)
    .map((phase) => shortPhaseText(phase, fits[phase]));
  const flat = fitNames
    .filter((name) => fits[name].slope === undefined)
    .map((name) => `${name}: the new build scores every kept position 0, so there is no slope`);
  return [...short, ...flat];
}

export function scaleVerdict(fits: Fits): ScaleVerdict {
  const reasons = invalidReasons(fits);
  const opening = fits.opening.slope;
  const ending = fits.ending.slope;
  const all = fits.all.slope;
  if (reasons.length > 0 || opening === undefined || ending === undefined || all === undefined) {
    return { kind: "invalid", reasons };
  }
  return slopesAgree(opening, ending) ? { kind: "pass", cpScale: all } : { kind: "diverged", opening, ending };
}

export function unscoredSearches(rows: readonly ScoredPosition[]): number {
  return rows.flatMap((row) => [row.reference, row.candidate]).filter((score) => score === undefined).length;
}

export function unscoredWarning(rows: readonly ScoredPosition[]): string | undefined {
  const unscored = unscoredSearches(rows);
  const searches = 2 * rows.length;
  return unscored > unscoredShareLimit * searches
    ? `WARNING: ${unscored} of ${searches} searches gave no exact score at ${scaleNodes} nodes: look into why`
    : undefined;
}

function slopeText(slope: number | undefined): string {
  return slope === undefined ? "-" : slope.toFixed(3);
}

export function formatFits(fits: Fits): string {
  const columns = ["fit", "positions", "no exact score", "mates dropped", `beyond ${scaleWindowCp} cp dropped`, "kept"];
  const header = [...columns, "slope"].join("\t");
  const lines = fitNames.map((name) => {
    const fit = fits[name];
    const counts = [fit.positions, fit.unscored, fit.mates, fit.beyond, fit.pairs.length];
    return [name, ...counts, slopeText(fit.slope)].join("\t");
  });
  return [header, ...lines].join("\n");
}

function scoreText(score: Score | undefined): string {
  if (score === undefined) {
    return "none";
  }
  return score.kind === "cp" ? `cp ${score.cp}` : `mate ${score.moves}`;
}

export function formatScoreRows(rows: readonly ScoredPosition[]): string {
  const header = "line\tphase\treference\tcandidate\tfate";
  const lines = rows.map((row) => {
    const fate = judge(row.reference, row.candidate).fate;
    return [row.line, row.phase, scoreText(row.reference), scoreText(row.candidate), fate].join("\t");
  });
  return [header, ...lines, ""].join("\n");
}

export function verdictText(verdict: ScaleVerdict, referenceTag: string, candidateTag: string): string {
  switch (verdict.kind) {
    case "pass":
      return (
        `PASS: cpScale for ${candidateTag} is ${verdict.cpScale.toFixed(3)} ` +
        `(${referenceTag} = cpScale x ${candidateTag})`
      );
    case "diverged":
      return (
        `FAIL: the opening slope ${slopeText(verdict.opening)} and the ending slope ${slopeText(verdict.ending)} ` +
        `differ by more than ${Math.round((slopeRatioLimit - 1) * 100)}%: take it to Angela and Murphy`
      );
    case "invalid":
      return `INVALID:\n${verdict.reasons.join("\n")}`;
  }
}
