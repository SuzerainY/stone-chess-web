import { createInterface } from "node:readline";

import { createLevelEngine, levelEngineArgs, serve } from "./level-uci";
import { absolutePath, invocationDir, pinnedRelease, startStone } from "./releases";

const usage = [
  "usage: npm run -s level:engine -- --level <beginner|casual|club|strongClub> [--shares <horizon>:<share>,...]",
  "       [--nodes <N>] --stone <stone binary>",
  "       --shares replaces a horizon level's shares, which must sum to 1, such as 1:0.35,3:0.65",
  "       --nodes plays the level at a node limit of N in place of its own strength",
].join("\n");

const exitCodes = { ok: 0, invalid: 2 } as const;

async function main(): Promise<number> {
  const args = levelEngineArgs(process.argv.slice(2));
  if (args === undefined) {
    console.error(usage);
    return exitCodes.invalid;
  }
  const stone = await startStone(pinnedRelease, absolutePath(args.stone, invocationDir()));
  const engine = createLevelEngine(args.level, args.strength, stone, (line) => process.stdout.write(`${line}\n`));
  try {
    await serve(engine, createInterface({ input: process.stdin, crlfDelay: Infinity }));
  } finally {
    await stone.close();
  }
  return exitCodes.ok;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`level-engine: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
