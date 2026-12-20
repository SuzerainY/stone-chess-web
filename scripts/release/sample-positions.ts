import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { parseArgs } from "node:util";

import { seededRandom } from "@/play/random";

import { absolutePath, buildStone, invocationDir, referenceRelease, startStone } from "./releases";
import {
  endingMaxWeight,
  formatSample,
  middlegameFirstPly,
  referenceLimitCp,
  samplePositions,
  type ScoreFen,
} from "./sampling";
import { finalScore, startUci, type UciEngine } from "./stone-process";

const usage = "usage: npm run sample:positions -- <held-out.txt> <stockfish> <work-dir> <seed> <out-file>";

const bandingNodes = 1_000_000;

const referenceNodes = 50_000;

const stockfishOptions = ["setoption name Threads value 1", "setoption name Hash value 16"];

const seedPattern = /^\d+$/;

function scorer(engine: UciEngine, nodes: number): ScoreFen {
  return async (fen) => {
    await engine.newGame();
    const search = await engine.search(`position fen ${fen}`, `go nodes ${nodes}`);
    return finalScore(search.info);
  };
}

async function startStockfish(path: string): Promise<UciEngine> {
  const stockfish = await startUci(path, []);
  for (const option of stockfishOptions) {
    await stockfish.setOption(option);
  }
  return stockfish;
}

async function sample(heldOut: string, stockfishPath: string, workDir: string, seed: number, outFile: string) {
  const text = await readFile(heldOut, "utf8");
  const lines = text.split(/\r?\n/).filter((line) => line !== "");
  const reference = await startStone(referenceRelease, await buildStone(referenceRelease, workDir));
  const stockfish = await startStockfish(stockfishPath);
  try {
    const result = await samplePositions(lines, seededRandom(seed), {
      reference: scorer(reference, referenceNodes),
      band: scorer(stockfish, bandingNodes),
    });
    const header = [
      `# Middlegame and ending: scripts/release/sample-positions.ts with seed ${seed}, from ${basename(heldOut)}`,
      `# (sha256 ${createHash("sha256").update(text).digest("hex")}, ${lines.length} lines).`,
      `# Ending: material weight ${endingMaxWeight} or less. Middlegame: more, from game ply ${middlegameFirstPly}.`,
      `# Only positions ${referenceLimitCp} cp or less from level for ${reference.name} at ${referenceNodes} nodes, with the site's`,
      `# desktop options, after ucinewgame: ${result.referenceScored} scored.`,
      `# Banded by ${stockfish.name} at ${bandingNodes} nodes, Threads 1, Hash 16, after ucinewgame: ${result.bandScored} scored.`,
      "# Halfmove clocks set to 0.",
    ];
    await writeFile(outFile, [...header, ...formatSample(result.chosen), ""].join("\n"));
    console.log(`wrote ${outFile}: ${result.chosen.length} positions`);
  } finally {
    await stockfish.close();
    await reference.close();
  }
}

async function main(): Promise<number> {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [heldOut, stockfish, workDir, seed, outFile, ...extra] = positionals;
  if (
    heldOut === undefined ||
    stockfish === undefined ||
    workDir === undefined ||
    seed === undefined ||
    !seedPattern.test(seed) ||
    outFile === undefined ||
    extra.length > 0
  ) {
    console.error(usage);
    return 2;
  }
  const path = (argument: string) => absolutePath(argument, invocationDir());
  await sample(path(heldOut), path(stockfish), path(workDir), Number(seed), path(outFile));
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
