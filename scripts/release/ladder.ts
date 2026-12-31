import { isKeyOf } from "@/lichess/json";
import type { HorizonShare, NonEmpty } from "@/play/horizon";
import { glanceHorizon } from "@/play/horizon-pick";
import { nodeLimit, type BelowFullLevelId, type HorizonLevelId, type LevelId, type Strength } from "@/play/levels";

import { parseCount } from "./bracket";
import { driftLevels, eloEstimate, eloText, type Decision, type DriftLevel, type MatchScore } from "./drift";
import { crossingPoint, fitSamples, hasTwoXs, predictedAt, slopeInterval, type FittedLine } from "./line-fit";

export const ladderPairings = ["club", "casual", "beginner", "beginnerAnchor"] as const;

export type LadderPairing = (typeof ladderPairings)[number];

export type LadderOpponent = "anchor" | "casual";

export type PairingSpec = {
  readonly level: HorizonLevelId;
  readonly opponent: LadderOpponent;
  readonly targetElo: number;
  readonly confirmWithinElo: number;
  readonly reportOnly: boolean;
};

export type LadderPoint = {
  readonly pairing: LadderPairing;
  readonly shallow: number;
  readonly firstOpening: number;
  readonly games: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
  readonly delta: number;
  readonly low: number;
  readonly high: number;
};

export type LadderFit =
  | { readonly kind: "line"; readonly line: FittedLine; readonly least: number; readonly most: number }
  | { readonly kind: "none"; readonly reason: string };

export type LadderCrossing =
  | { readonly kind: "crossing"; readonly shallow: number; readonly low: number; readonly high: number }
  | { readonly kind: "none"; readonly reason: string };

export type LadderVerdict = { readonly pass: boolean; readonly reasons: readonly string[] };

export const pairingSpecs: Readonly<Record<LadderPairing, PairingSpec>> = {
  club: { level: "club", opponent: "anchor", targetElo: 0, confirmWithinElo: 30, reportOnly: false },
  casual: { level: "casual", opponent: "anchor", targetElo: -250, confirmWithinElo: 50, reportOnly: false },
  beginner: { level: "beginner", opponent: "casual", targetElo: -250, confirmWithinElo: 50, reportOnly: false },
  beginnerAnchor: { level: "beginner", opponent: "anchor", targetElo: -500, confirmWithinElo: 50, reportOnly: true },
};

export const releasePairings = ["casual", "beginner"] as const satisfies readonly LadderPairing[];

export type ReleaseRuns = { readonly levels: readonly DriftLevel[]; readonly pairings: readonly LadderPairing[] };

export function releaseRuns(strengths: Readonly<Record<LevelId, Strength>>): ReleaseRuns {
  const limited = (level: DriftLevel) => nodeLimit(strengths[level]) !== undefined;
  const club: readonly LadderPairing[] = limited("club") ? [] : ["club"];
  return { levels: driftLevels.filter(limited), pairings: [...club, ...releasePairings] };
}

export function releaseRunNames(strengths: Readonly<Record<LevelId, Strength>>): readonly string[] {
  const { levels, pairings } = releaseRuns(strengths);
  return [...levels, ...pairings];
}

export const ladderFirstPairs = 300;

export const ladderExtensionPairs = 400;

export const reportBandElo = 100;

export const fewestLadderGames = 200;

export const defaultLadderGames = 400;

export const shallowStep = 0.01;

const shallowPattern = /^(?:0(?:\.\d{1,2})?|1(?:\.0{1,2})?)$/;

export const mostShallow = 1;

const searchedHorizon = 1;

const pointFields = [
  "pairing",
  "shallow",
  "firstOpening",
  "games",
  "wins",
  "draws",
  "losses",
  "delta",
  "low",
  "high",
] as const;

const pointsHeader = pointFields.join("\t");

type PointDraft = { readonly [Field in keyof LadderPoint]: LadderPoint[Field] | undefined };

export function isLadderPairing(value: string | undefined): value is LadderPairing {
  return isKeyOf(pairingSpecs, value);
}

export function parseShallowList(text: string): readonly number[] | undefined {
  const values = text.split(",").map((entry) => (shallowPattern.test(entry) ? Number(entry) : undefined));
  const valid = values.filter((value): value is number => value !== undefined);
  return valid.length === values.length && new Set(valid).size === valid.length ? valid : undefined;
}

function rounded(share: number): number {
  return Number(share.toFixed(6));
}

export function shallowShares(shallow: number): NonEmpty<HorizonShare> {
  const glance = { horizon: glanceHorizon, share: rounded(shallow) };
  const searched = { horizon: searchedHorizon, share: rounded(1 - shallow) };
  if (glance.share === 0) {
    return [searched];
  }
  return searched.share === 0 ? [glance] : [glance, searched];
}

export function sharesText(shares: readonly HorizonShare[]): string {
  return shares.map((entry) => `${entry.horizon}:${entry.share}`).join(",");
}

export const levelEngineScript = [
  "node_modules/vite-node/vite-node.mjs",
  "-c",
  "vitest.config.ts",
  "scripts/release/level-engine.ts",
  "--",
] as const;

export type LevelSetting =
  | { readonly kind: "own" }
  | { readonly kind: "shares"; readonly shares: readonly HorizonShare[] }
  | { readonly kind: "nodes"; readonly nodes: number };

export const ownSetting: LevelSetting = { kind: "own" };

function settingArgs(setting: LevelSetting): readonly string[] {
  switch (setting.kind) {
    case "own":
      return [];
    case "shares":
      return ["--shares", sharesText(setting.shares)];
    case "nodes":
      return ["--nodes", String(setting.nodes)];
  }
}

export function levelEngineCommand(level: BelowFullLevelId, setting: LevelSetting, stone: string): readonly string[] {
  return [...levelEngineScript, "--level", level, ...settingArgs(setting), "--stone", stone];
}

export function ladderPoint(
  match: Pick<LadderPoint, "pairing" | "shallow" | "firstOpening">,
  score: MatchScore,
): LadderPoint {
  const estimate = eloEstimate(score);
  return {
    ...match,
    games: score.wins + score.draws + score.losses,
    wins: score.wins,
    draws: score.draws,
    losses: score.losses,
    delta: estimate.delta,
    low: estimate.low,
    high: estimate.high,
  };
}

export function ladderLastOpening(point: Pick<LadderPoint, "firstOpening" | "games">): number {
  return point.firstOpening + point.games / 2 - 1;
}

function sharesOpenings(a: LadderPoint, b: LadderPoint): boolean {
  return a.firstOpening <= ladderLastOpening(b) && b.firstOpening <= ladderLastOpening(a);
}

export function ladderPointProblem(point: LadderPoint): string | undefined {
  const results = point.wins + point.draws + point.losses;
  if (point.games % 2 !== 0 || results !== point.games) {
    return `${point.games} games must be even and equal wins, draws and losses (${results})`;
  }
  const finite = [point.delta, point.low, point.high].every(Number.isFinite);
  return finite && point.low < point.delta && point.delta < point.high
    ? undefined
    : `delta ${eloText(point.delta)} needs a finite interval around it, ` +
        `not ${eloText(point.low)} to ${eloText(point.high)}`;
}

export function formatLadderPoints(points: readonly LadderPoint[]): string {
  const rows = points.map((point) => pointFields.map((field) => String(point[field])).join("\t"));
  return [pointsHeader, ...rows].map((row) => `${row}\n`).join("");
}

function parseNumber(text: string): number | undefined {
  const value = Number(text);
  return text.trim() === "" || !Number.isFinite(value) ? undefined : value;
}

function parseResult(text: string): number | undefined {
  return text === "0" ? 0 : parseCount(text);
}

function pointDraft(cells: readonly string[]): PointDraft {
  const cell = (field: keyof LadderPoint) => cells[pointFields.indexOf(field)] ?? "";
  const pairing = cell("pairing");
  return {
    pairing: isLadderPairing(pairing) ? pairing : undefined,
    shallow: parseNumber(cell("shallow")),
    firstOpening: parseCount(cell("firstOpening")),
    games: parseCount(cell("games")),
    wins: parseResult(cell("wins")),
    draws: parseResult(cell("draws")),
    losses: parseResult(cell("losses")),
    delta: parseNumber(cell("delta")),
    low: parseNumber(cell("low")),
    high: parseNumber(cell("high")),
  };
}

function isComplete(draft: PointDraft): draft is LadderPoint {
  return Object.values(draft).every((value) => value !== undefined);
}

function parseLadderLine(line: string): LadderPoint | string {
  const cells = line.split("\t");
  const draft = pointDraft(cells);
  if (cells.length !== pointFields.length || !isComplete(draft)) {
    return `expected ${pointFields.length} cells: a pairing, the shallow share, then counts, results and Elo`;
  }
  return ladderPointProblem(draft) ?? draft;
}

export function parseLadderPoints(text: string): readonly LadderPoint[] | string {
  const [header, ...lines] = text.split(/\r?\n/).filter((line) => line !== "");
  if (header !== pointsHeader) {
    return `the first line must be the header ${pointFields.join(" ")}`;
  }
  const points = lines.map(parseLadderLine);
  const problem = points.findIndex((point) => typeof point === "string");
  if (problem >= 0) {
    return `line ${problem + 2}: ${String(points[problem])}`;
  }
  const parsed = points.filter((point): point is LadderPoint => typeof point !== "string");
  return parsed.length > 0 ? parsed : "no points";
}

export function mixedPairings(points: readonly LadderPoint[]): string | undefined {
  const pairings = new Set(points.map((point) => point.pairing));
  return pairings.size > 1 ? `points from different pairings: ${[...pairings].join(", ")}` : undefined;
}

export function fitLadder(points: readonly LadderPoint[]): LadderFit {
  const samples = points.map((point) => ({ x: point.shallow, delta: point.delta, low: point.low, high: point.high }));
  if (!hasTwoXs(samples)) {
    return { kind: "none", reason: "a fit needs points at two shallow shares or more" };
  }
  const shallows = points.map((point) => point.shallow);
  return { kind: "line", line: fitSamples(samples), least: Math.min(...shallows), most: Math.max(...shallows) };
}

function shareText(shallow: number): string {
  return shallow.toFixed(3);
}

export function ladderCrossing(fit: Extract<LadderFit, { kind: "line" }>, targetElo: number): LadderCrossing {
  const [slopeLow, slopeHigh] = slopeInterval(fit.line);
  if (slopeHigh >= 0) {
    return {
      kind: "none",
      reason:
        `the slope's 95% interval, ${eloText(slopeLow)} to ${eloText(slopeHigh)} Elo a unit of share, ` +
        "is not below 0",
    };
  }
  const { at, margin } = crossingPoint(fit.line, targetElo);
  if (at < fit.least || at > fit.most) {
    return {
      kind: "none",
      reason:
        `delta reaches ${eloText(targetElo)} at a shallow share of ${shareText(at)}, ` +
        `outside the bracket ${shareText(fit.least)} to ${shareText(fit.most)}: add a point beyond it`,
    };
  }
  return { kind: "crossing", shallow: at, low: at - margin, high: at + margin };
}

export function confirmationShallow(shallow: number): number {
  return Number((Math.round(shallow / shallowStep) * shallowStep).toFixed(2));
}

export function ladderPointText(point: LadderPoint): string {
  return (
    `${point.pairing} at shallow share ${point.shallow}, ` +
    `openings ${point.firstOpening} to ${ladderLastOpening(point)}: ` +
    `${point.games} games, +${point.wins} =${point.draws} -${point.losses}: ` +
    `delta ${eloText(point.delta)} Elo (95%: ${eloText(point.low)} to ${eloText(point.high)})`
  );
}

export function ladderFitLines(points: readonly LadderPoint[], targetElo: number): readonly string[] {
  const fit = fitLadder(points);
  if (fit.kind === "none") {
    return [`no fit: ${fit.reason}`];
  }
  const [slopeLow, slopeHigh] = slopeInterval(fit.line);
  const interval = `95%: ${eloText(slopeLow)} to ${eloText(slopeHigh)}`;
  const slope = `fit: ${eloText(fit.line.slope)} Elo a unit of share (${interval})`;
  const result = ladderCrossing(fit, targetElo);
  return result.kind === "crossing"
    ? [
        `${slope}; delta ${eloText(targetElo)} at shallow share ${shareText(result.shallow)} ` +
          `(95%: ${shareText(result.low)} to ${shareText(result.high)})`,
        `confirm at shallow share ${confirmationShallow(result.shallow)}`,
      ]
    : [`${slope}; no crossing: ${result.reason}`];
}

export function ladderCrossed(points: readonly LadderPoint[], targetElo: number): boolean {
  const fit = fitLadder(points);
  return fit.kind === "line" && ladderCrossing(fit, targetElo).kind === "crossing";
}

export function ladderConfirmationProblem(
  bracket: readonly LadderPoint[],
  confirmation: readonly LadderPoint[],
): string | undefined {
  const [point] = confirmation;
  if (point === undefined || confirmation.length > 1) {
    return "the confirmation file must hold one point";
  }
  return bracket.some((other) => sharesOpenings(point, other))
    ? "the confirmation must play openings the bracket did not"
    : undefined;
}

export type LadderTarget = Pick<PairingSpec, "targetElo" | "confirmWithinElo">;

export function ladderVerdict(line: FittedLine, point: LadderPoint, target: LadderTarget): LadderVerdict {
  const { targetElo, confirmWithinElo } = target;
  const predicted = predictedAt(line, point.shallow).delta;
  const near = Math.abs(point.delta - targetElo) <= confirmWithinElo;
  const agrees = point.low <= predicted && predicted <= point.high;
  const measured = `delta ${eloText(point.delta)} Elo (95%: ${eloText(point.low)} to ${eloText(point.high)})`;
  return {
    pass: near && agrees,
    reasons: [
      `${measured} is ${near ? "within" : "beyond"} ${confirmWithinElo} Elo of ${eloText(targetElo)}`,
      `the fit predicts ${eloText(predicted)} Elo at shallow share ${point.shallow}, ` +
        `${agrees ? "inside" : "outside"} that interval`,
    ],
  };
}

export function reportOnlyText(point: LadderPoint, targetElo: number): string {
  const inside = Math.abs(point.delta - targetElo) <= reportBandElo;
  const band = `${eloText(targetElo - reportBandElo)} to ${eloText(targetElo + reportBandElo)}`;
  return inside
    ? `REPORT: delta ${eloText(point.delta)} Elo is inside ${band}`
    : `REPORT: delta ${eloText(point.delta)} Elo is outside ${band}: take it to Angela and Murphy`;
}

export function ladderDecisionText(pairing: LadderPairing, decision: Decision, offset: number): string {
  const { level, targetElo } = pairingSpecs[pairing];
  const from = `delta is ${eloText(offset)} Elo from the target of ${eloText(targetElo)}`;
  return decision === "keep"
    ? `${pairing}: KEEP ${level}'s shares (${from})`
    : `${pairing}: RE-SET ${level}'s shares (${from}). Bracket its shallow share with --pairing ${pairing}.`;
}
