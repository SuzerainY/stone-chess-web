import { makeFen } from "chessops/fen";
import type { Color } from "chessops/types";

import { whiteView, type Score } from "@/engine/score";

import { phases, type Phase, type SetPosition } from "./positions";
import { meanOffset, reducedMajorAxis, type Pair, type ScaleFit } from "./scale-statistics";
import { finalScore, type UciEngine } from "./stone-process";

export type ScoredPosition = {
  readonly line: number;
  readonly phase: Phase;
  readonly turn: Color;
  readonly reference: Score | undefined;
  readonly candidate: Score | undefined;
};

export type KeptPair = Pair & { readonly turn: Color };

export type Judgement =
  | { readonly fate: "kept"; readonly pair: KeptPair }
  | { readonly fate: "unscored" | "mate" | "beyond" };

export type FitName = Phase | "all";

export type Fit = {
  readonly positions: number;
  readonly unscored: number;
  readonly mates: number;
  readonly beyond: number;
  readonly pairs: readonly KeptPair[];
  readonly fit: ScaleFit | undefined;
};

export type Fits = Readonly<Record<FitName, Fit>>;

export type Offsets = Readonly<Record<"all" | Color, number | undefined>>;

export type ScaleVerdict =
  | { readonly kind: "pass"; readonly cpScale: number; readonly warnings: readonly string[] }
  | { readonly kind: "fail"; readonly reasons: readonly string[] }
  | { readonly kind: "invalid"; readonly reasons: readonly string[] };

type Measured = Readonly<Record<FitName, ScaleFit>>;

export const scaleNodes = 50_000;

export const scaleWindowCp = 300;

export const fewestKeptPerPhase = 20;

export const slopeRatioLimit = 1.25;

export const agreementFloor = 0.5;

export const looseAgreement = 0.7;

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
      turn: position.position.turn,
      reference: await measureScore(reference, position),
      candidate: await measureScore(candidate, position),
    });
  }
  return rows;
}

export function judge(row: ScoredPosition): Judgement {
  const { reference, candidate } = row;
  if (reference === undefined || candidate === undefined) {
    return { fate: "unscored" };
  }
  if (reference.kind === "mate" || candidate.kind === "mate") {
    return { fate: "mate" };
  }
  const inside = Math.abs(reference.cp) <= scaleWindowCp && Math.abs(candidate.cp) <= scaleWindowCp;
  return inside
    ? { fate: "kept", pair: { candidate: candidate.cp, reference: reference.cp, turn: row.turn } }
    : { fate: "beyond" };
}

function fitOf(rows: readonly ScoredPosition[]): Fit {
  const judgements = rows.map(judge);
  const pairs = judgements.flatMap((judgement) => (judgement.fate === "kept" ? [judgement.pair] : []));
  const count = (fate: Judgement["fate"]) => judgements.filter((judgement) => judgement.fate === fate).length;
  return {
    positions: rows.length,
    unscored: count("unscored"),
    mates: count("mate"),
    beyond: count("beyond"),
    pairs,
    fit: reducedMajorAxis(pairs),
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

export function scaleOffsets(fits: Fits): Offsets {
  const pairs = fits.all.pairs;
  const byTurn = (turn: Color) => meanOffset(pairs.filter((pair) => pair.turn === turn));
  return { all: meanOffset(pairs), white: byTurn("white"), black: byTurn("black") };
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
    .filter((name) => fits[name].fit === undefined)
    .map((name) => `${name}: a build gives every kept position the same score, so there is no slope`);
  return [...short, ...flat];
}

function measured(fits: Fits): Measured | undefined {
  const opening = fits.opening.fit;
  const middlegame = fits.middlegame.fit;
  const ending = fits.ending.fit;
  const all = fits.all.fit;
  return opening && middlegame && ending && all ? { opening, middlegame, ending, all } : undefined;
}

function slopeText(slope: number): string {
  return slope.toFixed(3);
}

function failures(fits: Measured): readonly string[] {
  const floor = phases
    .filter((phase) => fits[phase].r < agreementFloor)
    .map(
      (phase) =>
        `builds rank these positions too differently for one scale in ${phase}: ` +
        "add positions or take it to Angela and Murphy",
    );
  const opening = fits.opening.slope;
  const ending = fits.ending.slope;
  const diverged = slopesAgree(opening, ending)
    ? []
    : [
        `the opening slope ${slopeText(opening)} and the ending slope ${slopeText(ending)} differ by more than ` +
          `${Math.round((slopeRatioLimit - 1) * 100)}%: take it to Angela and Murphy`,
      ];
  return [...floor, ...diverged];
}

function warnings(fits: Measured): readonly string[] {
  return phases
    .filter((phase) => fits[phase].r < looseAgreement)
    .map((phase) => `${phase}: r ${fits[phase].r.toFixed(2)} is below ${looseAgreement}, so the builds agree loosely`);
}

export function scaleVerdict(fits: Fits): ScaleVerdict {
  const reasons = invalidReasons(fits);
  const fitted = measured(fits);
  if (reasons.length > 0 || fitted === undefined) {
    return { kind: "invalid", reasons };
  }
  const failed = failures(fitted);
  return failed.length > 0
    ? { kind: "fail", reasons: failed }
    : { kind: "pass", cpScale: fitted.all.slope, warnings: warnings(fitted) };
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

function fitCells(fit: ScaleFit | undefined): readonly string[] {
  return fit === undefined
    ? ["-", "-", "-"]
    : [fit.r.toFixed(2), slopeText(fit.slope), `${slopeText(fit.low)} to ${slopeText(fit.high)}`];
}

export function formatFits(fits: Fits): string {
  const counts = ["positions", "no exact score", "mates dropped", `beyond ${scaleWindowCp} cp dropped`, "kept"];
  const header = ["fit", ...counts, "r", "slope", "95% interval"].join("\t");
  const lines = fitNames.map((name) => {
    const fit = fits[name];
    const values = [fit.positions, fit.unscored, fit.mates, fit.beyond, fit.pairs.length];
    return [name, ...values, ...fitCells(fit.fit)].join("\t");
  });
  return [header, ...lines].join("\n");
}

function offsetText(offset: number | undefined): string {
  return offset === undefined ? "-" : `${offset >= 0 ? "+" : ""}${offset.toFixed(1)}`;
}

export function formatOffsets(offsets: Offsets): string {
  return (
    `offset, new build minus reference over kept positions (information only): ` +
    `all ${offsetText(offsets.all)} cp, White to move ${offsetText(offsets.white)} cp, ` +
    `Black to move ${offsetText(offsets.black)} cp`
  );
}

function scoreText(score: Score | undefined): string {
  if (score === undefined) {
    return "none";
  }
  return score.kind === "cp" ? `cp ${score.cp}` : `mate ${score.moves}`;
}

export function formatScoreRows(rows: readonly ScoredPosition[]): string {
  const header = "line\tphase\tturn\treference\tcandidate\tfate";
  const lines = rows.map((row) =>
    [row.line, row.phase, row.turn, scoreText(row.reference), scoreText(row.candidate), judge(row).fate].join("\t"),
  );
  return [header, ...lines, ""].join("\n");
}

export function verdictText(verdict: ScaleVerdict, referenceTag: string, candidateTag: string): string {
  switch (verdict.kind) {
    case "pass":
      return [
        ...verdict.warnings.map((warning) => `WARNING: ${warning}`),
        `PASS: cpScale for ${candidateTag} is ${slopeText(verdict.cpScale)} ` +
          `(${referenceTag} = cpScale x ${candidateTag}, about each build's own mean)`,
      ].join("\n");
    case "fail":
      return verdict.reasons.map((reason) => `FAIL: ${reason}`).join("\n");
    case "invalid":
      return `INVALID:\n${verdict.reasons.join("\n")}`;
  }
}
