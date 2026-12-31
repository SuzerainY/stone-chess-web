import { spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { levelStrengths, nodeLimit } from "@/play/levels";

import { fitReport, formatPoints, lastOpening, matchPoint, pointProblem, pointText, type BracketPoint } from "./bracket";
import {
  bookFormat,
  bookOpenings,
  combinedScore,
  driftHashMb,
  eloEstimate,
  estimateText,
  extendedDecision,
  extensionPairs,
  fastchessArgs,
  fewestOpenings,
  firstDecision,
  firstPairs,
  matchScore,
  readMatch,
  referenceNodeLimits,
  resetText,
  type BookFormat,
  type Decision,
  type DriftLevel,
  type MatchEngine,
  type MatchScore,
} from "./drift";
import { driftMode, type Bracket, type DriftMode, type Ladder } from "./drift-options";
import {
  formatLadderPoints,
  ladderCrossed,
  ladderDecisionText,
  ladderExtensionPairs,
  ladderFirstPairs,
  ladderFitLines,
  ladderLastOpening,
  ladderPoint,
  ladderPointProblem,
  ladderPointText,
  levelEngineCommand,
  ownSetting,
  pairingSpecs,
  releaseRunNames,
  releaseRuns,
  reportOnlyText,
  shallowShares,
  type LadderOpponent,
  type LadderPairing,
  type LadderPoint,
} from "./ladder";
import {
  absolutePath,
  buildStone,
  invocationDir,
  pinnedRelease,
  referenceRelease,
  startStone,
  type Release,
} from "./releases";

const usage = [
  "usage: npm run check:drift -- [--smoke <pairs>] <work-dir> <fastchess> <book.pgn|book.epd> <out-dir>",
  "   or: npm run check:drift -- --level <club|strongClub> --nodes <N,N,...> [--start <opening>] [--games <games>]",
  "       [--smoke <pairs>] <work-dir> <fastchess> <book.pgn|book.epd> <out-dir>",
  "   or: npm run check:drift -- --pairing <club|casual|beginner|beginnerAnchor> --shallow <s,s,...> [--start <opening>]",
  "       [--games <games>] [--smoke <pairs>] <work-dir> <fastchess> <book.pgn|book.epd> <out-dir>",
].join("\n");

const checkout = fileURLToPath(new URL("../..", import.meta.url)).replaceAll("\\", "/").replace(/\/$/, "");

const exitCodes = { pass: 0, reset: 1, invalid: 2 } as const;

type Setup = {
  readonly fastchess: string;
  readonly book: string;
  readonly format: BookFormat;
  readonly out: string;
  readonly candidate: string;
  readonly reference: string;
};

type Part = {
  readonly candidate: MatchEngine;
  readonly reference: MatchEngine;
  readonly start: number;
  readonly pairs: number;
  readonly dir: string;
  readonly label: string;
};

function refuseSpaces(paths: readonly string[]) {
  const spaced = paths.filter((path) => path.includes(" "));
  if (spaced.length > 0) {
    throw new Error(`fastchess cannot take a path with a space: ${spaced.join(", ")}`);
  }
}

async function checkedBook(book: string, needed: number): Promise<BookFormat> {
  const format = bookFormat(book);
  if (format === undefined) {
    throw new Error(`${book}: the book must be .pgn or .epd`);
  }
  const openings = bookOpenings(await readFile(book, "utf8"), format);
  if (openings < needed) {
    throw new Error(`${book} has ${openings} openings; the drift match needs at least ${needed}`);
  }
  return format;
}

async function checkedBuild(release: Release, workDir: string): Promise<string> {
  const path = await buildStone(release, workDir);
  const engine = await startStone(release, path, [], [`setoption name Hash value ${driftHashMb}`]);
  await engine.close();
  return path;
}

function runFastchess(fastchess: string, args: readonly string[], dir: string): Promise<number | null> {
  const output = createWriteStream(`${dir}/fastchess.log`);
  const child = spawn(fastchess, args, { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.pipe(output);
  child.stderr.pipe(output);
  return new Promise((resolve, reject) => {
    child.on("error", (error) => reject(new Error(`${fastchess}: ${error.message}`)));
    child.on("close", (code) => output.end(() => resolve(code)));
  });
}

function levelNodes(level: DriftLevel): number {
  const nodes = nodeLimit(levelStrengths[level]);
  if (nodes === undefined) {
    throw new Error(`${level} has no node limit`);
  }
  return nodes;
}

function stoneAt(path: string, nodes: number): MatchEngine {
  return { kind: "stone", path, nodes };
}

function levelAt(setup: Setup, level: DriftLevel, nodes: number): MatchEngine {
  return levelProcess(levelEngineCommand(level, { kind: "nodes", nodes }, setup.candidate));
}

function levelPart(setup: Setup, level: DriftLevel, start: number, pairs: number, name: string): Part {
  return {
    candidate: levelAt(setup, level, levelNodes(level)),
    reference: stoneAt(setup.reference, referenceNodeLimits[level]),
    start,
    pairs,
    dir: `${setup.out}/${level}/${name}`,
    label: `${level} ${name}`,
  };
}

async function playPart(setup: Setup, part: Part): Promise<MatchScore> {
  const { dir } = part;
  await mkdir(dir, { recursive: true });
  const args = fastchessArgs({
    candidate: part.candidate,
    reference: part.reference,
    book: setup.book,
    format: setup.format,
    start: part.start,
    pairs: part.pairs,
    dir,
  });
  const started = performance.now();
  const code = await runFastchess(setup.fastchess, args, dir);
  const seconds = Math.round((performance.now() - started) / 1000);
  const match = readMatch(await readFile(`${dir}/events.ndjson`, "utf8").catch(() => ""), part.pairs);
  if (code !== 0 || match.kind === "invalid") {
    const problems = match.kind === "invalid" ? match.problems : [];
    throw new Error(`${dir}: fastchess exited with ${code}; the run is invalid:\n${problems.join("\n")}`);
  }
  const score = matchScore(match.games);
  console.log(`${part.label}: ${estimateText(score, eloEstimate(score))}, in ${seconds} s`);
  return score;
}

type ReleaseMatch = {
  readonly name: string;
  readonly targetElo: number;
  readonly firstPairs: number;
  readonly extensionPairs: number;
  readonly part: (start: number, pairs: number, name: string) => Part;
  readonly report: (decision: Decision, offset: number) => string;
};

function levelMatch(setup: Setup, level: DriftLevel): ReleaseMatch {
  const nodes = levelNodes(level);
  return {
    name: level,
    targetElo: 0,
    firstPairs,
    extensionPairs,
    part: (start, pairs, name) => levelPart(setup, level, start, pairs, name),
    report: (decision, offset) =>
      decision === "keep" ? `${level}: KEEP ${nodes} nodes` : resetText(level, nodes, offset),
  };
}

function pairingPart(setup: Setup, pairing: LadderPairing, start: number, pairs: number, name: string): Part {
  const spec = pairingSpecs[pairing];
  return {
    candidate: levelProcess(levelEngineCommand(spec.level, ownSetting, setup.candidate)),
    reference: ladderOpponents[spec.opponent](setup),
    start,
    pairs,
    dir: `${setup.out}/${pairing}/${name}`,
    label: `${pairing} ${name}`,
  };
}

function pairingMatch(setup: Setup, pairing: LadderPairing): ReleaseMatch {
  return {
    name: pairing,
    targetElo: pairingSpecs[pairing].targetElo,
    firstPairs: ladderFirstPairs,
    extensionPairs: ladderExtensionPairs,
    part: (start, pairs, name) => pairingPart(setup, pairing, start, pairs, name),
    report: (decision, offset) => ladderDecisionText(pairing, decision, offset),
  };
}

function releaseMatches(setup: Setup): readonly ReleaseMatch[] {
  const { levels, pairings } = releaseRuns(levelStrengths);
  return [
    ...levels.map((level) => levelMatch(setup, level)),
    ...pairings.map((pairing) => pairingMatch(setup, pairing)),
  ];
}

async function checkMatch(setup: Setup, match: ReleaseMatch): Promise<Decision> {
  const first = await playPart(setup, match.part(1, match.firstPairs, "first"));
  const firstOffset = eloEstimate(first).delta - match.targetElo;
  const decision = firstDecision(firstOffset);
  if (decision !== "extend") {
    console.log(match.report(decision, firstOffset));
    return decision;
  }
  const extension = await playPart(setup, match.part(match.firstPairs + 1, match.extensionPairs, "extension"));
  const all = combinedScore(first, extension);
  const estimate = eloEstimate(all);
  console.log(`${match.name} all: ${estimateText(all, estimate)}`);
  const offset = estimate.delta - match.targetElo;
  const extended = extendedDecision(offset);
  console.log(match.report(extended, offset));
  return extended;
}

async function smoke(setup: Setup, pairs: number): Promise<number> {
  for (const match of releaseMatches(setup)) {
    await playPart(setup, match.part(1, pairs, "smoke"));
  }
  console.log("SMOKE: a test of the setup, not a decision");
  return exitCodes.pass;
}

function bracketPart(setup: Setup, bracket: Bracket, nodes: number): Part {
  return {
    candidate: levelAt(setup, bracket.level, nodes),
    reference: stoneAt(setup.reference, referenceNodeLimits[bracket.level]),
    start: bracket.firstOpening,
    pairs: bracket.pairs,
    dir: `${setup.out}/${bracket.level}/${nodes}`,
    label: `${bracket.level} ${nodes} nodes`,
  };
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function allPlayed<T>(runs: readonly Promise<T>[]): Promise<readonly T[]> {
  const settled = await Promise.allSettled(runs);
  const failures = settled.flatMap((result) => (result.status === "rejected" ? [errorText(result.reason)] : []));
  if (failures.length > 0) {
    throw new Error(failures.join("\n"));
  }
  return settled.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
}

function playInParallel(setup: Setup, bracket: Bracket): Promise<readonly BracketPoint[]> {
  const match = { level: bracket.level, referenceNodes: referenceNodeLimits[bracket.level] };
  return allPlayed(
    bracket.nodes.map(async (nodes) => {
      const score = await playPart(setup, bracketPart(setup, bracket, nodes));
      return matchPoint({ ...match, nodes, firstOpening: bracket.firstOpening }, score);
    }),
  );
}

async function bracketSmoke(setup: Setup, bracket: Bracket): Promise<number> {
  await playInParallel(setup, bracket);
  console.log("SMOKE: a test of the setup, not a decision");
  return exitCodes.pass;
}

async function playBracket(setup: Setup, bracket: Bracket): Promise<number> {
  const points = [...(await playInParallel(setup, bracket))].sort((a, b) => a.nodes - b.nodes);
  points.forEach((point) => console.log(pointText(point)));
  const problems = points.flatMap((point) => {
    const problem = pointProblem(point);
    return problem === undefined ? [] : [`${point.nodes} nodes: ${problem}`];
  });
  if (problems.length > 0) {
    throw new Error(`a point cannot be fitted:\n${problems.join("\n")}`);
  }
  const file = `${setup.out}/${bracket.level}/points.tsv`;
  await writeFile(file, formatPoints(points));
  console.log(`points: ${file}`);
  if (points.length < 2) {
    console.log("one point: check it against the bracket with npm run fit:drift -- --confirm");
    return exitCodes.pass;
  }
  const report = fitReport(points);
  report.lines.forEach((line) => console.log(line));
  return report.crossed ? exitCodes.pass : exitCodes.reset;
}

async function check(setup: Setup): Promise<number> {
  const decisions: Decision[] = [];
  for (const match of releaseMatches(setup)) {
    decisions.push(await checkMatch(setup, match));
  }
  return decisions.every((decision) => decision === "keep") ? exitCodes.pass : exitCodes.reset;
}

function levelProcess(args: readonly string[]): MatchEngine {
  return { kind: "level", node: process.execPath.replaceAll("\\", "/"), checkout, args };
}

const ladderOpponents: Readonly<Record<LadderOpponent, (setup: Setup) => MatchEngine>> = {
  anchor: (setup) => stoneAt(setup.reference, referenceNodeLimits.club),
  casual: (setup) => levelProcess(levelEngineCommand("casual", ownSetting, setup.candidate)),
};

function ladderPart(setup: Setup, ladder: Ladder, shallow: number): Part {
  const spec = pairingSpecs[ladder.pairing];
  const setting = { kind: "shares", shares: shallowShares(shallow) } as const;
  return {
    candidate: levelProcess(levelEngineCommand(spec.level, setting, setup.candidate)),
    reference: ladderOpponents[spec.opponent](setup),
    start: ladder.firstOpening,
    pairs: ladder.pairs,
    dir: `${setup.out}/${ladder.pairing}/${shallow}`,
    label: `${ladder.pairing} at shallow share ${shallow}`,
  };
}

function playLadderPoints(setup: Setup, ladder: Ladder): Promise<readonly LadderPoint[]> {
  return allPlayed(
    ladder.shallow.map(async (shallow) => {
      const score = await playPart(setup, ladderPart(setup, ladder, shallow));
      return ladderPoint({ pairing: ladder.pairing, shallow, firstOpening: ladder.firstOpening }, score);
    }),
  );
}

async function ladderSmoke(setup: Setup, ladder: Ladder): Promise<number> {
  await playLadderPoints(setup, ladder);
  console.log("SMOKE: a test of the setup, not a decision");
  return exitCodes.pass;
}

function reportPoints(points: readonly LadderPoint[], targetElo: number): number {
  points.forEach((point) => console.log(reportOnlyText(point, targetElo)));
  return exitCodes.pass;
}

function fitPoints(points: readonly LadderPoint[], targetElo: number): number {
  if (points.length < 2) {
    console.log("one point: check it against the bracket with npm run fit:ladder -- --confirm");
    return exitCodes.pass;
  }
  ladderFitLines(points, targetElo).forEach((line) => console.log(line));
  return ladderCrossed(points, targetElo) ? exitCodes.pass : exitCodes.reset;
}

async function playLadder(setup: Setup, ladder: Ladder): Promise<number> {
  const spec = pairingSpecs[ladder.pairing];
  const points = [...(await playLadderPoints(setup, ladder))].sort((a, b) => a.shallow - b.shallow);
  points.forEach((point) => console.log(ladderPointText(point)));
  const file = `${setup.out}/${ladder.pairing}/points.tsv`;
  await writeFile(file, formatLadderPoints(points));
  console.log(`points: ${file}`);
  const problems = points.flatMap((point) => {
    const problem = ladderPointProblem(point);
    return problem === undefined ? [] : [`shallow share ${point.shallow}: ${problem}`];
  });
  if (problems.length > 0) {
    throw new Error(`a point cannot be fitted:\n${problems.join("\n")}`);
  }
  return spec.reportOnly ? reportPoints(points, spec.targetElo) : fitPoints(points, spec.targetElo);
}

type PlayMode = Exclude<DriftMode, { readonly kind: "invalid" }>;

function modeDirs(mode: PlayMode, out: string): readonly string[] {
  switch (mode.kind) {
    case "release":
    case "smoke":
      return releaseRunNames(levelStrengths).map((name) => `${out}/${name}`);
    case "bracket":
    case "bracketSmoke":
      return [`${out}/${mode.bracket.level}`];
    case "ladder":
    case "ladderSmoke":
      return [`${out}/${mode.ladder.pairing}`];
  }
}

function neededOpenings(mode: PlayMode): number {
  switch (mode.kind) {
    case "release":
    case "smoke":
      return Math.max(fewestOpenings, ladderFirstPairs + ladderExtensionPairs);
    case "bracket":
    case "bracketSmoke":
      return lastOpening({ firstOpening: mode.bracket.firstOpening, games: 2 * mode.bracket.pairs });
    case "ladder":
    case "ladderSmoke":
      return ladderLastOpening({ firstOpening: mode.ladder.firstOpening, games: 2 * mode.ladder.pairs });
  }
}

function play(setup: Setup, mode: PlayMode): Promise<number> {
  switch (mode.kind) {
    case "release":
      return check(setup);
    case "smoke":
      return smoke(setup, mode.pairs);
    case "bracket":
      return playBracket(setup, mode.bracket);
    case "bracketSmoke":
      return bracketSmoke(setup, mode.bracket);
    case "ladder":
      return playLadder(setup, mode.ladder);
    case "ladderSmoke":
      return ladderSmoke(setup, mode.ladder);
  }
}

async function main(): Promise<number> {
  const text = { type: "string" } as const;
  const { values, positionals } = parseArgs({
    options: { smoke: text, level: text, nodes: text, start: text, games: text, pairing: text, shallow: text },
    allowPositionals: true,
  });
  const [workArg, fastchessArg, bookArg, outArg, ...extra] = positionals;
  const mode = driftMode(values);
  if (workArg === undefined || fastchessArg === undefined || bookArg === undefined || outArg === undefined) {
    console.error(usage);
    return exitCodes.invalid;
  }
  if (extra.length > 0 || mode.kind === "invalid") {
    console.error(mode.kind === "invalid" ? `${mode.problem}\n${usage}` : usage);
    return exitCodes.invalid;
  }
  const path = (argument: string) => absolutePath(argument, invocationDir());
  const [workDir, fastchess, book, out] = [path(workArg), path(fastchessArg), path(bookArg), path(outArg)];
  if (modeDirs(mode, out).some((dir) => existsSync(dir))) {
    throw new Error(`${out} already holds a drift run; give a new folder`);
  }
  const format = await checkedBook(book, neededOpenings(mode));
  const candidate = await checkedBuild(pinnedRelease, workDir);
  const reference = await checkedBuild(referenceRelease, workDir);
  refuseSpaces([candidate, reference, book, out, process.execPath, checkout]);
  return play({ fastchess, book, format, out, candidate, reference }, mode);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`check-drift: ${errorText(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
