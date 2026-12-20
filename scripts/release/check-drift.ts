import { spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { levelStrengths, nodeLimit } from "@/play/levels";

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
  firstGuessNodes,
  firstPairs,
  matchScore,
  readMatch,
  referenceNodeLimits,
  type BookFormat,
  type Decision,
  type DriftLevel,
  type MatchScore,
} from "./drift";
import {
  absolutePath,
  buildStone,
  invocationDir,
  pinnedRelease,
  referenceRelease,
  startStone,
  type Release,
} from "./releases";

const usage = "usage: npm run check:drift -- [--smoke <pairs>] <work-dir> <fastchess> <book.pgn|book.epd> <out-dir>";

const exitCodes = { pass: 0, reset: 1, invalid: 2 } as const;

const pairsPattern = /^[1-9]\d*$/;

type Setup = {
  readonly fastchess: string;
  readonly book: string;
  readonly format: BookFormat;
  readonly out: string;
  readonly candidate: string;
  readonly reference: string;
};

type Part = { readonly start: number; readonly pairs: number; readonly name: string };

function refuseSpaces(paths: readonly string[]) {
  const spaced = paths.filter((path) => path.includes(" "));
  if (spaced.length > 0) {
    throw new Error(`fastchess cannot take a path with a space: ${spaced.join(", ")}`);
  }
}

async function checkedBook(book: string): Promise<BookFormat> {
  const format = bookFormat(book);
  if (format === undefined) {
    throw new Error(`${book}: the book must be .pgn or .epd`);
  }
  const openings = bookOpenings(await readFile(book, "utf8"), format);
  if (openings < fewestOpenings) {
    throw new Error(`${book} has ${openings} openings; the drift match needs at least ${fewestOpenings}`);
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

async function playPart(setup: Setup, level: DriftLevel, part: Part): Promise<MatchScore> {
  const dir = `${setup.out}/${level}/${part.name}`;
  await mkdir(dir, { recursive: true });
  const args = fastchessArgs({
    candidate: { path: setup.candidate, nodes: levelNodes(level) },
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
  console.log(`${level} ${part.name}: ${estimateText(score, eloEstimate(score))}, in ${seconds} s`);
  return score;
}

function report(level: DriftLevel, decision: Decision, delta: number): void {
  const nodes = levelNodes(level);
  if (decision === "keep") {
    console.log(`${level}: KEEP ${nodes} nodes`);
    return;
  }
  const guess = firstGuessNodes(nodes, delta);
  console.log(
    `${level}: RE-SET ${nodes} nodes. ` +
      (guess === undefined ? "Delta is infinite, so there is no first guess. " : `First guess: ${guess} nodes. `) +
      "Confirm it with another drift run, and with Club's floor in the depth check.",
  );
}

async function checkLevel(setup: Setup, level: DriftLevel): Promise<Decision> {
  const first = await playPart(setup, level, { start: 1, pairs: firstPairs, name: "first" });
  const firstDelta = eloEstimate(first).delta;
  const decision = firstDecision(firstDelta);
  if (decision !== "extend") {
    report(level, decision, firstDelta);
    return decision;
  }
  const extension = await playPart(setup, level, { start: firstPairs + 1, pairs: extensionPairs, name: "extension" });
  const all = combinedScore(first, extension);
  const estimate = eloEstimate(all);
  console.log(`${level} all: ${estimateText(all, estimate)}`);
  const extended = extendedDecision(estimate.delta);
  report(level, extended, estimate.delta);
  return extended;
}

async function smoke(setup: Setup, pairs: number): Promise<number> {
  for (const level of driftLevels) {
    await playPart(setup, level, { start: 1, pairs, name: "smoke" });
  }
  console.log("SMOKE: a test of the setup, not a decision");
  return exitCodes.pass;
}

async function check(setup: Setup): Promise<number> {
  const decisions: Decision[] = [];
  for (const level of driftLevels) {
    decisions.push(await checkLevel(setup, level));
  }
  return decisions.every((decision) => decision === "keep") ? exitCodes.pass : exitCodes.reset;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({ options: { smoke: { type: "string" } }, allowPositionals: true });
  const [workArg, fastchessArg, bookArg, outArg, ...extra] = positionals;
  const smokePairs = values.smoke;
  if (
    workArg === undefined ||
    fastchessArg === undefined ||
    bookArg === undefined ||
    outArg === undefined ||
    extra.length > 0 ||
    (smokePairs !== undefined && !pairsPattern.test(smokePairs))
  ) {
    console.error(usage);
    return exitCodes.invalid;
  }
  const path = (argument: string) => absolutePath(argument, invocationDir());
  const [workDir, fastchess, book, out] = [path(workArg), path(fastchessArg), path(bookArg), path(outArg)];
  const levels = driftLevels.map((level) => `${out}/${level}`);
  if (levels.some((dir) => existsSync(dir))) {
    throw new Error(`${out} already holds a drift run; give a new folder`);
  }
  const format = await checkedBook(book);
  const candidate = await checkedBuild(pinnedRelease, workDir);
  const reference = await checkedBuild(referenceRelease, workDir);
  refuseSpaces([candidate, reference, book, out]);
  const setup = { fastchess, book, format, out, candidate, reference };
  return smokePairs === undefined ? check(setup) : smoke(setup, Number(smokePairs));
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`check-drift: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
