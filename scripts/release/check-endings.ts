import { parseArgs } from "node:util";

import { belowFullLevels, levelStrengths } from "@/play/levels";

import { stoneSearch } from "./level-uci";
import { absolutePath, buildStone, invocationDir, pinnedRelease, startStone } from "./releases";
import type { UciEngine } from "./stone-process";
import { isWon, playEnding, resultText, wonEndings, type EndingResult } from "./won-endings";

const usage = "usage: npm run check:endings -- <work-dir>";

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

async function playAll(attacker: UciEngine, defender: UciEngine): Promise<readonly EndingResult[]> {
  const players = { attacker: stoneSearch(attacker), defender: stoneSearch(defender) };
  const results: EndingResult[] = [];
  for (const level of belowFullLevels) {
    for (const ending of wonEndings) {
      await Promise.all([attacker.newGame(), defender.newGame()]);
      const result = await playEnding(level, levelStrengths[level], ending, players);
      console.log(resultText(result));
      results.push(result);
    }
  }
  return results;
}

async function check(workDir: string): Promise<number> {
  const stone = await buildStone(pinnedRelease, workDir);
  const attacker = await startStone(pinnedRelease, stone);
  const defender = await startStone(pinnedRelease, stone);
  try {
    const results = await playAll(attacker, defender);
    const lost = results.filter((result) => !isWon(result)).length;
    console.log(
      lost === 0
        ? `PASS: every level below Full strength wins all ${wonEndings.length} endings`
        : `FAIL: ${lost} of ${results.length} won endings were not won`,
    );
    return lost === 0 ? exitCodes.pass : exitCodes.fail;
  } finally {
    await Promise.all([attacker.close(), defender.close()]);
  }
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
    console.error(`check-endings: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
