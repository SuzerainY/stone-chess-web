import { spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { levelStrengths, nodeLimit } from "@/play/levels";

import { fitReport, formatPoints, lastOpening, matchPoint, pointProblem, pointText, type BracketPoint } from "./bracket";
import {
  bookFormat,
  bookOpenings,
  combinedScore,
  driftHashMb,
  driftLevels,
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
  type MatchScore,
} from "./drift";
import { driftMode, type Bracket, type DriftMode } from "./drift-options";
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
].join("\n");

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
  readonly nodes: number;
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

function levelPart(setup: Setup, level: DriftLevel, start: number, pairs: number, name: string): Part {
  const dir = `${setup.out}/${level}/${name}`;
  return { nodes: levelNodes(level), start, pairs, dir, label: `${level} ${name}` };
}

async function playPart(setup: Setup, level: DriftLevel, part: Part): Promise<MatchScore> {
  const { dir } = part;
  await mkdir(dir, { recursive: true });
  const args = fastchessArgs({
    candidate: { path: setup.candidate, nodes: part.nodes },
    reference: { path: setup.reference, nodes: referenceNodeLimits[level] },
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

function report(level: DriftLevel, decision: Decision, delta: number): void {
  const nodes = levelNodes(level);
  if (decision === "keep") {
    console.log(`${level}: KEEP ${nodes} nodes`);
    return;
  }
  console.log(resetText(level, nodes, delta));
}

async function checkLevel(setup: Setup, level: DriftLevel): Promise<Decision> {
  const first = await playPart(setup, level, levelPart(setup, level, 1, firstPairs, "first"));
  const firstDelta = eloEstimate(first).delta;
  const decision = firstDecision(firstDelta);
  if (decision !== "extend") {
    report(level, decision, firstDelta);
    return decision;
  }
  const extension = await playPart(setup, level, levelPart(setup, level, firstPairs + 1, extensionPairs, "extension"));
  const all = combinedScore(first, extension);
  const estimate = eloEstimate(all);
  console.log(`${level} all: ${estimateText(all, estimate)}`);
  const extended = extendedDecision(estimate.delta);
  report(level, extended, estimate.delta);
  return extended;
}

async function smoke(setup: Setup, pairs: number): Promise<number> {
  for (const level of driftLevels) {
    await playPart(setup, level, levelPart(setup, level, 1, pairs, "smoke"));
  }
  console.log("SMOKE: a test of the setup, not a decision");
  return exitCodes.pass;
}

function bracketParts(setup: Setup, bracket: Bracket): readonly Part[] {
  return bracket.nodes.map((nodes) => ({
    nodes,
    start: bracket.firstOpening,
    pairs: bracket.pairs,
    dir: `${setup.out}/${bracket.level}/${nodes}`,
    label: `${bracket.level} ${nodes} nodes`,
  }));
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function playInParallel(setup: Setup, bracket: Bracket): Promise<readonly BracketPoint[]> {
  const match = { level: bracket.level, referenceNodes: referenceNodeLimits[bracket.level] };
  const settled = await Promise.allSettled(
    bracketParts(setup, bracket).map(async (part) => {
      const score = await playPart(setup, bracket.level, part);
      return matchPoint({ ...match, nodes: part.nodes, firstOpening: part.start }, score);
    }),
  );
  const failures = settled.flatMap((result) => (result.status === "rejected" ? [errorText(result.reason)] : []));
  if (failures.length > 0) {
    throw new Error(failures.join("\n"));
  }
  return settled.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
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
  for (const level of driftLevels) {
    decisions.push(await checkLevel(setup, level));
  }
  return decisions.every((decision) => decision === "keep") ? exitCodes.pass : exitCodes.reset;
}

type PlayMode = Exclude<DriftMode, { readonly kind: "invalid" }>;

function modeLevels(mode: PlayMode): readonly DriftLevel[] {
  return mode.kind === "bracket" || mode.kind === "bracketSmoke" ? [mode.bracket.level] : driftLevels;
}

function neededOpenings(mode: PlayMode): number {
  return mode.kind === "bracket" || mode.kind === "bracketSmoke"
    ? lastOpening({ firstOpening: mode.bracket.firstOpening, games: 2 * mode.bracket.pairs })
    : fewestOpenings;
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
  }
}

async function main(): Promise<number> {
  const text = { type: "string" } as const;
  const { values, positionals } = parseArgs({
    options: { smoke: text, level: text, nodes: text, start: text, games: text },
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
  if (modeLevels(mode).some((level) => existsSync(`${out}/${level}`))) {
    throw new Error(`${out} already holds a drift run; give a new folder`);
  }
  const format = await checkedBook(book, neededOpenings(mode));
  const candidate = await checkedBuild(pinnedRelease, workDir);
  const reference = await checkedBuild(referenceRelease, workDir);
  refuseSpaces([candidate, reference, book, out]);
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
