import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { readPositionSet, type SetPosition } from "./positions";
import { absolutePath, buildStone, invocationDir, pinnedRelease, referenceRelease, startStone } from "./releases";
import {
  formatFits,
  formatOffsets,
  formatScoreRows,
  scaleFits,
  scaleOffsets,
  scaleVerdict,
  scorePositions,
  unscoredWarning,
  verdictText,
  type ScaleVerdict,
} from "./score-scale";

const usage = "usage: npm run check:scale -- <work-dir>";

const exitCodes: Readonly<Record<ScaleVerdict["kind"], number>> = { pass: 0, fail: 1, invalid: 2 };

async function scoreBoth(workDir: string, positions: readonly SetPosition[]) {
  const reference = await startStone(referenceRelease, await buildStone(referenceRelease, workDir));
  try {
    const candidate = await startStone(pinnedRelease, await buildStone(pinnedRelease, workDir));
    try {
      return await scorePositions(reference, candidate, positions);
    } finally {
      await candidate.close();
    }
  } finally {
    await reference.close();
  }
}

async function check(workDir: string): Promise<number> {
  const rows = await scoreBoth(workDir, await readPositionSet());
  const rowsFile = join(workDir, `scale-${pinnedRelease.tag}.tsv`);
  await writeFile(rowsFile, formatScoreRows(rows));
  const fits = scaleFits(rows);
  const verdict = scaleVerdict(fits);
  console.log(formatFits(fits));
  console.log(formatOffsets(scaleOffsets(fits)));
  console.log(`every score, in White's view: ${rowsFile}`);
  const warning = unscoredWarning(rows);
  if (warning !== undefined) {
    console.log(warning);
  }
  console.log(verdictText(verdict, referenceRelease.tag, pinnedRelease.tag));
  return exitCodes[verdict.kind];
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
    console.error(`check-scale: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
