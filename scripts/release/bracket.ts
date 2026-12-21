import { driftLevels, eloEstimate, eloText, type DriftLevel, type MatchScore } from "./drift";

export type BracketPoint = {
  readonly level: DriftLevel;
  readonly nodes: number;
  readonly referenceNodes: number;
  readonly firstOpening: number;
  readonly games: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
  readonly delta: number;
  readonly low: number;
  readonly high: number;
};

export type Line = {
  readonly kind: "line";
  readonly centre: number;
  readonly deltaAtCentre: number;
  readonly weight: number;
  readonly spread: number;
  readonly slope: number;
  readonly fewestNodes: number;
  readonly mostNodes: number;
};

export type Fit = Line | { readonly kind: "none"; readonly reason: string };

export type Crossing =
  | { readonly kind: "crossing"; readonly nodes: number; readonly low: number; readonly high: number }
  | { readonly kind: "none"; readonly reason: string };

export type Prediction = { readonly delta: number; readonly error: number };

export type ConfirmationVerdict = { readonly pass: boolean; readonly reasons: readonly string[] };

export const fewestBracketGames = 1200;

export const confirmWithinElo = 25;

export const pointFields = [
  "level",
  "nodes",
  "referenceNodes",
  "firstOpening",
  "games",
  "wins",
  "draws",
  "losses",
  "delta",
  "low",
  "high",
] as const;

const confidenceZ = 1.959964;

const countPattern = /^[1-9]\d*$/;

const pointsHeader = pointFields.join("\t");

export function parseCount(text: string): number | undefined {
  return countPattern.test(text) ? Number(text) : undefined;
}

export function parseNodeList(text: string): readonly number[] | undefined {
  const nodes = text.split(",").map(parseCount);
  const counts = nodes.filter((count): count is number => count !== undefined);
  return counts.length === nodes.length && new Set(counts).size === counts.length ? counts : undefined;
}

export function lastOpening(point: Pick<BracketPoint, "firstOpening" | "games">): number {
  return point.firstOpening + point.games / 2 - 1;
}

export function sharesOpenings(a: BracketPoint, b: BracketPoint): boolean {
  return a.firstOpening <= lastOpening(b) && b.firstOpening <= lastOpening(a);
}

export function pointProblem(point: BracketPoint): string | undefined {
  const results = point.wins + point.draws + point.losses;
  if (point.games % 2 !== 0 || results !== point.games) {
    return `${point.games} games must be even and equal wins, draws and losses (${results})`;
  }
  const finite = [point.delta, point.low, point.high].every(Number.isFinite);
  if (!finite || !(point.low < point.delta && point.delta < point.high)) {
    return `delta ${eloText(point.delta)} needs a finite interval around it, not ${eloText(point.low)} to ${eloText(point.high)}`;
  }
  return undefined;
}

export function formatPoints(points: readonly BracketPoint[]): string {
  const rows = points.map((point) => pointFields.map((field) => String(point[field])).join("\t"));
  return [pointsHeader, ...rows].map((row) => `${row}\n`).join("");
}

type PointDraft = { readonly [Field in keyof BracketPoint]: BracketPoint[Field] | undefined };

function parseLevel(text: string): DriftLevel | undefined {
  return driftLevels.find((level) => level === text);
}

function parseResult(text: string): number | undefined {
  return text === "0" ? 0 : parseCount(text);
}

function parseElo(text: string): number | undefined {
  const value = Number(text);
  return text.trim() === "" || !Number.isFinite(value) ? undefined : value;
}

function pointDraft(cells: readonly string[]): PointDraft {
  const cell = (field: keyof BracketPoint) => cells[pointFields.indexOf(field)] ?? "";
  return {
    level: parseLevel(cell("level")),
    nodes: parseCount(cell("nodes")),
    referenceNodes: parseCount(cell("referenceNodes")),
    firstOpening: parseCount(cell("firstOpening")),
    games: parseCount(cell("games")),
    wins: parseResult(cell("wins")),
    draws: parseResult(cell("draws")),
    losses: parseResult(cell("losses")),
    delta: parseElo(cell("delta")),
    low: parseElo(cell("low")),
    high: parseElo(cell("high")),
  };
}

function isComplete(draft: PointDraft): draft is BracketPoint {
  return Object.values(draft).every((value) => value !== undefined);
}

function parsePointLine(line: string): BracketPoint | string {
  const cells = line.split("\t");
  const draft = pointDraft(cells);
  if (cells.length !== pointFields.length || !isComplete(draft)) {
    return `expected ${pointFields.length} cells: a level, then counts, results and Elo`;
  }
  return pointProblem(draft) ?? draft;
}

export function parsePoints(text: string): readonly BracketPoint[] | string {
  const [header, ...lines] = text.split(/\r?\n/).filter((line) => line !== "");
  if (header !== pointsHeader) {
    return `the first line must be the header ${pointFields.join(" ")}`;
  }
  const points = lines.map(parsePointLine);
  const problem = points.findIndex((point) => typeof point === "string");
  if (problem >= 0) {
    return `line ${problem + 2}: ${String(points[problem])}`;
  }
  const parsed = points.filter((point): point is BracketPoint => typeof point !== "string");
  return parsed.length > 0 ? parsed : "no points";
}

export function mixedPoints(points: readonly BracketPoint[]): string | undefined {
  const kinds = new Set(points.map((point) => `${point.level} against ${point.referenceNodes} nodes`));
  return kinds.size > 1 ? `points from different matches: ${[...kinds].join(", ")}` : undefined;
}

function standardError(point: BracketPoint): number {
  return (point.high - point.low) / (2 * confidenceZ);
}

function weightedSum(points: readonly BracketPoint[], term: (point: BracketPoint) => number): number {
  return points.reduce((sum, point) => sum + term(point) / standardError(point) ** 2, 0);
}

export function fitLine(points: readonly BracketPoint[]): Fit {
  const nodes = points.map((point) => point.nodes);
  if (new Set(nodes).size < 2) {
    return { kind: "none", reason: "a fit needs points at two node limits or more" };
  }
  const weight = weightedSum(points, () => 1);
  const centre = weightedSum(points, (point) => Math.log2(point.nodes)) / weight;
  const deltaAtCentre = weightedSum(points, (point) => point.delta) / weight;
  const spread = weightedSum(points, (point) => (Math.log2(point.nodes) - centre) ** 2);
  const covariance = weightedSum(points, (point) => (Math.log2(point.nodes) - centre) * (point.delta - deltaAtCentre));
  return {
    kind: "line",
    centre,
    deltaAtCentre,
    weight,
    spread,
    slope: covariance / spread,
    fewestNodes: Math.min(...nodes),
    mostNodes: Math.max(...nodes),
  };
}

export function slopeInterval(line: Line): readonly [number, number] {
  const margin = confidenceZ / Math.sqrt(line.spread);
  return [line.slope - margin, line.slope + margin];
}

export function predictedDelta(line: Line, nodes: number): Prediction {
  const offset = Math.log2(nodes) - line.centre;
  return {
    delta: line.deltaAtCentre + line.slope * offset,
    error: Math.sqrt(1 / line.weight + offset ** 2 / line.spread),
  };
}

export function crossing(line: Line): Crossing {
  const [slopeLow, slopeHigh] = slopeInterval(line);
  if (slopeLow <= 0) {
    return {
      kind: "none",
      reason: `the slope's 95% interval, ${eloText(slopeLow)} to ${eloText(slopeHigh)} Elo a doubling, is not above 0`,
    };
  }
  const at = line.centre - line.deltaAtCentre / line.slope;
  const nodes = Math.round(2 ** at);
  if (nodes < line.fewestNodes || nodes > line.mostNodes) {
    return {
      kind: "none",
      reason: `delta reaches 0 at ${nodes} nodes, outside the bracket ${line.fewestNodes} to ${line.mostNodes}: add a point beyond it`,
    };
  }
  const margin = (confidenceZ * predictedDelta(line, 2 ** at).error) / line.slope;
  return { kind: "crossing", nodes, low: Math.round(2 ** (at - margin)), high: Math.round(2 ** (at + margin)) };
}

export function confirmationProblem(
  bracket: readonly BracketPoint[],
  confirmation: readonly BracketPoint[],
): string | undefined {
  const [point] = confirmation;
  if (point === undefined || confirmation.length > 1) {
    return "the confirmation file must hold one point";
  }
  return bracket.some((other) => sharesOpenings(point, other))
    ? "the confirmation must play openings the bracket did not"
    : undefined;
}

export function confirmationVerdict(line: Line, point: BracketPoint): ConfirmationVerdict {
  const predicted = predictedDelta(line, point.nodes).delta;
  const near = Math.abs(point.delta) <= confirmWithinElo;
  const agrees = point.low <= predicted && predicted <= point.high;
  const measured = `delta ${eloText(point.delta)} Elo (95%: ${eloText(point.low)} to ${eloText(point.high)})`;
  return {
    pass: near && agrees,
    reasons: [
      `${measured} is ${near ? "within" : "beyond"} ${confirmWithinElo} Elo of 0`,
      `the fit predicts ${eloText(predicted)} Elo at ${point.nodes} nodes, ${agrees ? "inside" : "outside"} that interval`,
    ],
  };
}

export function pointText(point: BracketPoint): string {
  return (
    `${point.level} ${point.nodes} nodes, openings ${point.firstOpening} to ${lastOpening(point)}: ` +
    `${point.games} games, +${point.wins} =${point.draws} -${point.losses}: ` +
    `delta ${eloText(point.delta)} Elo (95%: ${eloText(point.low)} to ${eloText(point.high)})`
  );
}

export function fitText(line: Line, result: Crossing): string {
  const [slopeLow, slopeHigh] = slopeInterval(line);
  const slope = `${eloText(line.slope)} Elo a doubling (95%: ${eloText(slopeLow)} to ${eloText(slopeHigh)})`;
  return result.kind === "crossing"
    ? `fit: ${slope}; delta 0 at ${result.nodes} nodes (95%: ${result.low} to ${result.high})`
    : `fit: ${slope}; no crossing: ${result.reason}`;
}

export type PointMatch = {
  readonly level: DriftLevel;
  readonly nodes: number;
  readonly referenceNodes: number;
  readonly firstOpening: number;
};

export function matchPoint(match: PointMatch, score: MatchScore): BracketPoint {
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

export type FitReport = { readonly lines: readonly string[]; readonly crossed: boolean };

export function fitReport(points: readonly BracketPoint[]): FitReport {
  const fit = fitLine(points);
  if (fit.kind === "none") {
    return { lines: [`no fit: ${fit.reason}`], crossed: false };
  }
  const result = crossing(fit);
  return { lines: [fitText(fit, result)], crossed: result.kind === "crossing" };
}
