import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { parseArgs } from "node:util";

import { seededRandom } from "@/play/random";

import {
  endingMaxWeight,
  formatSample,
  middlegameFirstPly,
  samplePositions,
  type ScoreFen,
} from "./sampling";
import { finalScore, startUci, type UciEngine } from "./stone-process";

const usage = "usage: npm run sample:positions -- <held-out.txt> <stockfish> <seed> <out-file>";

const bandingNodes = 1_000_000;

const stockfishOptions = ["setoption name Threads value 1", "setoption name Hash value 16"];

const seedPattern = /^\d+$/;

function scorer(stockfish: UciEngine): ScoreFen {
  return async (fen) => {
    await stockfish.newGame();
    const search = await stockfish.search(`position fen ${fen}`, `go nodes ${bandingNodes}`);
    return finalScore(search.info);
  };
}

async function sample(heldOut: string, stockfishPath: string, seed: number, outFile: string): Promise<void> {
  const text = await readFile(heldOut, "utf8");
  const lines = text.split(/\r?\n/).filter((line) => line !== "");
  const stockfish = await startUci(stockfishPath, []);
  try {
    for (const option of stockfishOptions) {
      await stockfish.setOption(option);
    }
    const result = await samplePositions(lines, seededRandom(seed), scorer(stockfish));
    const header = [
      `# Middlegame and ending: scripts/release/sample-positions.ts with seed ${seed}, from ${basename(heldOut)}`,
      `# (sha256 ${createHash("sha256").update(text).digest("hex")}, ${lines.length} lines), ${result.scored} scored.`,
      `# Ending: material weight ${endingMaxWeight} or less. Middlegame: more, from game ply ${middlegameFirstPly}.`,
      `# Banded by ${stockfish.name} at ${bandingNodes} nodes, Threads 1, Hash 16, after ucinewgame;`,
      "# halfmove clocks set to 0.",
    ];
    await writeFile(outFile, [...header, ...formatSample(result.chosen), ""].join("\n"));
    console.log(`wrote ${outFile}: ${result.chosen.length} positions from ${result.scored} scored`);
  } finally {
    await stockfish.close();
  }
}

async function main(): Promise<number> {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [heldOut, stockfish, seed, outFile, ...extra] = positionals;
  if (
    heldOut === undefined ||
    stockfish === undefined ||
    seed === undefined ||
    !seedPattern.test(seed) ||
    outFile === undefined ||
    extra.length > 0
  ) {
    console.error(usage);
    return 2;
  }
  await sample(heldOut, stockfish, Number(seed), outFile);
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`sample-positions: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  },
);
