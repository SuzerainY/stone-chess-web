import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { levelStrengths, nodeLimit } from "@/play/levels";

import {
  baselineDifferences,
  baselineRows,
  depthProblem,
  depthsByPhase,
  depthVerdict,
  formatDepthRows,
  formatDepthSummary,
  measureDepths,
  measuredLimits,
  parseDepthRows,
  type DepthRow,
} from "./depth";
import { parsePositionSet, type SetPosition } from "./positions";
import {
  absolutePath,
  buildStone,
  invocationDir,
  pinnedRelease,
  referenceRelease,
  startStone,
  type Release,
} from "./releases";

const usage = "usage: npm run check:depth -- [--write-baseline] <work-dir>";
const positionsFile = fileURLToPath(new URL("./data/positions.txt", import.meta.url));
const baselineFile = fileURLToPath(new URL(`./data/depth-${referenceRelease.tag}.tsv`, import.meta.url));

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

async function readPositions(): Promise<readonly SetPosition[]> {
  const parsed = parsePositionSet(await readFile(positionsFile, "utf8"));
  if (parsed.kind === "error") {
    throw new Error(`${positionsFile} line ${parsed.line}: ${parsed.problem}`);
  }
  const unfit = parsed.positions.flatMap((position) => {
    const problem = depthProblem(position.position);
    return problem === undefined ? [] : [`line ${position.line}: ${problem}`];
  });
  if (unfit.length > 0) {
    throw new Error(`${positionsFile} has positions the depth check excludes: ${unfit.join(", ")}`);
  }
  return parsed.positions;
}

async function measure(
  release: Release,
  workDir: string,
  positions: readonly SetPosition[],
  limits: readonly number[],
) {
  const engine = await startStone(release, await buildStone(release, workDir));
  try {
    return await measureDepths(engine, positions, limits);
  } finally {
    await engine.close();
  }
}

async function readBaseline(): Promise<readonly DepthRow[]> {
  const rows = parseDepthRows(await readFile(baselineFile, "utf8"));
  if (typeof rows === "string") {
    throw new Error(`${baselineFile}: ${rows}`);
  }
  return rows;
}

function clubNodeLimit(): number {
  const nodes = nodeLimit(levelStrengths.club);
  if (nodes === undefined) {
    throw new Error("Club has no node limit");
  }
  return nodes;
}

async function check(workDir: string, writeBaseline: boolean): Promise<number> {
  const positions = await readPositions();
  const clubNodes = clubNodeLimit();
  const limits = measuredLimits(clubNodes);
  const reference = await measure(referenceRelease, workDir, positions, limits);
  if (writeBaseline) {
    const rows = baselineRows(reference);
    await writeFile(baselineFile, formatDepthRows(rows));
    console.log(`wrote ${baselineFile}: ${rows.length} searches`);
    return exitCodes.pass;
  }
  const differences = baselineDifferences(await readBaseline(), baselineRows(reference));
  if (differences.length > 0) {
    throw new Error(`${referenceRelease.tag} no longer gives its baseline:\n${differences.join("\n")}`);
  }
  const candidate = await measure(pinnedRelease, workDir, positions, limits);
  const rowsFile = join(workDir, `depth-${pinnedRelease.tag}.tsv`);
  await writeFile(rowsFile, formatDepthRows(candidate));
  const summary = depthsByPhase(reference, candidate, limits);
  const verdict = depthVerdict(candidate, clubNodes);
  console.log(formatDepthSummary(summary, referenceRelease.tag, pinnedRelease.tag));
  console.log(`every search: ${rowsFile}`);
  console.log(`${verdict.pass ? "PASS" : "FAIL"}: ${verdict.reason}`);
  return verdict.pass ? exitCodes.pass : exitCodes.fail;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    options: { "write-baseline": { type: "boolean", default: false } },
    allowPositionals: true,
  });
  const [workDir, ...extra] = positionals;
  if (workDir === undefined || extra.length > 0) {
    console.error(usage);
    return exitCodes.invalid;
  }
  return check(absolutePath(workDir, invocationDir()), values["write-baseline"]);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`check-depth: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
