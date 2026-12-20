import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  drawsPass,
  formatResults,
  goldenDifferences,
  measureOffers,
  offerResults,
  pairResults,
  parseGolden,
  type GoldenOffer,
} from "./draw-golden";
import {
  absolutePath,
  buildStone,
  invocationDir,
  pinnedRelease,
  referenceRelease,
  startStone,
  type Release,
} from "./releases";

const usage = "usage: npm run check:draws -- <work-dir>";
const goldenFile = fileURLToPath(new URL("./data/draw-offers.txt", import.meta.url));

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

async function readGolden(): Promise<readonly GoldenOffer[]> {
  const parsed = parseGolden(await readFile(goldenFile, "utf8"));
  if (parsed.kind === "error") {
    throw new Error(`${goldenFile}:\n${parsed.problems.join("\n")}`);
  }
  return parsed.offers;
}

async function measure(release: Release, workDir: string, offers: readonly GoldenOffer[]) {
  const engine = await startStone(release, await buildStone(release, workDir));
  try {
    return await measureOffers(engine, offers);
  } finally {
    await engine.close();
  }
}

async function check(workDir: string): Promise<number> {
  const offers = await readGolden();
  const differences = goldenDifferences(offers, await measure(referenceRelease, workDir, offers));
  if (differences.length > 0) {
    throw new Error(`${referenceRelease.tag} no longer gives the golden scores:\n${differences.join("\n")}`);
  }
  const results = offerResults(offers, await measure(pinnedRelease, workDir, offers));
  const pairs = pairResults(results);
  const pass = drawsPass(results, pairs);
  console.log(formatResults(results, pairs));
  console.log(
    pass
      ? `PASS: ${pinnedRelease.tag} keeps every golden verdict but the expected flips, and every pair agrees`
      : `FAIL: ${pinnedRelease.tag} changes a verdict or splits a pair: take it to Angela`,
  );
  return pass ? exitCodes.pass : exitCodes.fail;
}

async function main(): Promise<number> {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [workDir, ...extra] = positionals;
  if (workDir === undefined || extra.length > 0) {
    console.error(usage);
    return exitCodes.invalid;
  }
  return check(absolutePath(workDir, invocationDir()));
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`check-draws: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
