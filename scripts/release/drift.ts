import { isObject, numberField, parseJson, stringField, type JsonObject } from "@/lichess/json";

export type Decision = "keep" | "reset" | "extend";

export type BookFormat = "pgn" | "epd";

export type GameRecord = {
  readonly game: number;
  readonly round: number;
  readonly white: string;
  readonly black: string;
  readonly result: string;
};

export type MatchRecord =
  | { readonly kind: "ok"; readonly games: readonly GameRecord[] }
  | { readonly kind: "invalid"; readonly problems: readonly string[] };

export type MatchScore = {
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
  readonly pairs: readonly number[];
};

export type EloEstimate = { readonly delta: number; readonly low: number; readonly high: number };

export type StoneAtNodes = { readonly kind: "stone"; readonly path: string; readonly nodes: number };

export type LevelProcess = {
  readonly kind: "level";
  readonly node: string;
  readonly checkout: string;
  readonly args: readonly string[];
};

export type MatchEngine = StoneAtNodes | LevelProcess;

export type MatchSpec = {
  readonly candidate: MatchEngine;
  readonly reference: MatchEngine;
  readonly book: string;
  readonly format: BookFormat;
  readonly start: number;
  readonly pairs: number;
  readonly dir: string;
};

export const candidateName = "new";

export const referenceName = "base";

export const driftHashMb = 16;

export const levelClock = "60+1";

export const driftLevels = ["club", "strongClub"] as const;

export type DriftLevel = (typeof driftLevels)[number];

export const referenceNodeLimits: Readonly<Record<DriftLevel, number>> = { club: 400, strongClub: 10_000 };

export const firstPairs = 200;

export const extensionPairs = 400;

export const fewestOpenings = firstPairs + extensionPairs;

export const keepWithinElo = 30;

export const resetFromElo = 70;

export const extendedResetFromElo = 50;

export const eloPerDoubling = 120;

const confidenceZ = 1.959964;

const resultPoints: Readonly<Record<string, number>> = { "1-0": 1, "0-1": 0, "1/2-1/2": 0.5 };

const pgnResultLine = /(?:^|\s)(?:1-0|0-1|1\/2-1\/2|\*)\s*$/;

export function bookFormat(path: string): BookFormat | undefined {
  const extension = path.toLowerCase().split(".").at(-1);
  return extension === "pgn" || extension === "epd" ? extension : undefined;
}

export function bookOpenings(text: string, format: BookFormat): number {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  return format === "epd"
    ? lines.filter((line) => line !== "").length
    : lines.filter((line) => !line.startsWith("[") && pgnResultLine.test(line)).length;
}

function engineTokens(engine: MatchEngine, name: string): readonly string[] {
  switch (engine.kind) {
    case "stone":
      return [`cmd=${engine.path}`, `name=${name}`, `nodes=${engine.nodes}`, `option.Hash=${driftHashMb}`];
    case "level":
      return [
        `cmd=${engine.node}`,
        `name=${name}`,
        `dir=${engine.checkout}`,
        `args=${engine.args.join(" ")}`,
        `tc=${levelClock}`,
      ];
  }
}

export function fastchessArgs(spec: MatchSpec): readonly string[] {
  return [
    "-engine",
    ...engineTokens(spec.candidate, candidateName),
    "-engine",
    ...engineTokens(spec.reference, referenceName),
    "-each",
    "proto=uci",
    "-openings",
    `file=${spec.book}`,
    `format=${spec.format}`,
    "order=sequential",
    `start=${spec.start}`,
    "-rounds",
    String(spec.pairs),
    "-repeat",
    "-concurrency",
    "1",
    "-events",
    `file=${spec.dir}/events.ndjson`,
    "-pgnout",
    `file=${spec.dir}/games.pgn`,
    "append=false",
  ];
}

type Event = { readonly kind: string; readonly fields: JsonObject };

function events(text: string): readonly Event[] {
  return text
    .split(/\r?\n/)
    .map((line) => parseJson(line))
    .filter(isObject)
    .map((fields) => ({ kind: stringField(fields, "event") ?? "", fields }));
}

function startedGames(all: readonly Event[]): ReadonlyMap<number, JsonObject> {
  return new Map(
    all
      .filter((event) => event.kind === "game_started")
      .map((event) => [numberField(event.fields, "game") ?? -1, event.fields] as const),
  );
}

function gameRecord(finished: JsonObject, started: JsonObject | undefined): GameRecord | string {
  const game = numberField(finished, "game") ?? -1;
  const termination = stringField(finished, "termination");
  const result = stringField(finished, "result") ?? "";
  if (termination !== "normal") {
    return `game ${game} ended by ${termination ?? "an unknown termination"}: ${stringField(finished, "reason") ?? ""}`;
  }
  const round = started === undefined ? undefined : numberField(started, "round");
  const white = started === undefined ? undefined : stringField(started, "white");
  const black = started === undefined ? undefined : stringField(started, "black");
  if (round === undefined || white === undefined || black === undefined || resultPoints[result] === undefined) {
    return `game ${game} has no start, players or result`;
  }
  return { game, round, white, black, result };
}

function pairingProblems(games: readonly GameRecord[], pairs: number): readonly string[] {
  const rounds = new Map<number, GameRecord[]>();
  games.forEach((game) => rounds.set(game.round, [...(rounds.get(game.round) ?? []), game]));
  const unpaired = [...rounds].filter(
    ([, pair]) => pair.length !== 2 || pair[0]?.white !== pair[1]?.black || pair[0]?.black !== pair[1]?.white,
  );
  return [
    ...(games.length === 2 * pairs ? [] : [`${games.length} games finished, not ${2 * pairs}`]),
    ...unpaired.map(([round]) => `round ${round} is not one game with each colour`),
  ];
}

export function readMatch(text: string, pairs: number): MatchRecord {
  const all = events(text);
  const started = startedGames(all);
  const records = all
    .filter((event) => event.kind === "game_finished")
    .map((event) => gameRecord(event.fields, started.get(numberField(event.fields, "game") ?? -1)));
  const games = records.filter((record): record is GameRecord => typeof record !== "string");
  const finish = all.find((event) => event.kind === "tournament_finished");
  const problems = [
    ...records.filter((record): record is string => typeof record === "string"),
    ...all.filter((event) => event.kind === "game_aborted").map(() => "a game was aborted"),
    ...(stringField(finish?.fields ?? {}, "reason") === "completed" ? [] : ["the tournament did not complete"]),
    ...pairingProblems(games, pairs),
  ];
  return problems.length === 0 ? { kind: "ok", games } : { kind: "invalid", problems };
}

function candidatePoints(game: GameRecord): number {
  const whitePoints = resultPoints[game.result] ?? 0;
  return game.white === candidateName ? whitePoints : 1 - whitePoints;
}

export function matchScore(games: readonly GameRecord[]): MatchScore {
  const points = games.map(candidatePoints);
  const rounds = new Map<number, number>();
  games.forEach((game, index) => rounds.set(game.round, (rounds.get(game.round) ?? 0) + (points[index] ?? 0)));
  return {
    wins: points.filter((point) => point === 1).length,
    draws: points.filter((point) => point === 0.5).length,
    losses: points.filter((point) => point === 0).length,
    pairs: [...rounds.values()].map((sum) => sum / 2),
  };
}

export function combinedScore(first: MatchScore, second: MatchScore): MatchScore {
  return {
    wins: first.wins + second.wins,
    draws: first.draws + second.draws,
    losses: first.losses + second.losses,
    pairs: [...first.pairs, ...second.pairs],
  };
}

export function eloFromScore(score: number): number {
  return 400 * Math.log10(score / (1 - score));
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function eloEstimate(score: MatchScore): EloEstimate {
  const average = mean(score.pairs);
  const variance = mean(score.pairs.map((pair) => (pair - average) ** 2));
  const margin = confidenceZ * Math.sqrt(variance / score.pairs.length);
  return {
    delta: eloFromScore(average),
    low: eloFromScore(Math.max(0, average - margin)),
    high: eloFromScore(Math.min(1, average + margin)),
  };
}

export function firstDecision(delta: number): Decision {
  const size = Math.abs(delta);
  if (size <= keepWithinElo) {
    return "keep";
  }
  return size >= resetFromElo ? "reset" : "extend";
}

export function extendedDecision(delta: number): Decision {
  return Math.abs(delta) < extendedResetFromElo ? "keep" : "reset";
}

export function firstGuessNodes(nodes: number, delta: number): number | undefined {
  return Number.isFinite(delta) ? Math.round(nodes * 2 ** (-delta / eloPerDoubling)) : undefined;
}

const resetConfirmations: Readonly<Record<DriftLevel, string>> = {
  club: "Confirm it with another drift run, and with Club's floor in the depth check.",
  strongClub: "Confirm it with another drift run.",
};

export function resetText(level: DriftLevel, nodes: number, delta: number): string {
  const guess = firstGuessNodes(nodes, delta);
  const guessText =
    guess === undefined ? "Delta is infinite, so there is no first guess." : `First guess: ${guess} nodes.`;
  return `${level}: RE-SET ${nodes} nodes. ${guessText} ${resetConfirmations[level]}`;
}

export function eloText(elo: number): string {
  return Number.isFinite(elo) ? `${elo >= 0 ? "+" : ""}${elo.toFixed(1)}` : elo > 0 ? "+inf" : "-inf";
}

export function estimateText(score: MatchScore, estimate: EloEstimate): string {
  const games = score.wins + score.draws + score.losses;
  return (
    `${games} games, +${score.wins} =${score.draws} -${score.losses}: ` +
    `delta ${eloText(estimate.delta)} Elo (95%: ${eloText(estimate.low)} to ${eloText(estimate.high)})`
  );
}
