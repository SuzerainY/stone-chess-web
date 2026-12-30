import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { parseArgs, promisify } from "node:util";

import { listFile, listFileText, release2, syncedList, type ToolList } from "./type-doc";

const run = promisify(execFile);

const usage = "usage: npm run sync:position-types -- <position-types program> <stone-chess-go checkout>";

const exitCodes = { ok: 0, failed: 1, invalid: 2 } as const;

async function sync(program: string, checkout: string): Promise<number> {
  const tool = JSON.parse((await run(program, ["-list"])).stdout) as ToolList;
  const doc = (await run("git", ["-C", checkout, "show", `${release2.commit}:docs/position-types.md`])).stdout;
  const synced = syncedList(tool, doc, release2);
  if (synced.kind === "error") {
    console.error(synced.problems.join("\n"));
    return exitCodes.failed;
  }
  await writeFile(listFile(release2.list), listFileText(synced.list));
  console.log(`wrote ${synced.list.types.length} types of position types ${release2.list} to ${listFile(release2.list)}`);
  return exitCodes.ok;
}

async function main(): Promise<number> {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [program, checkout, ...extra] = positionals;
  if (program === undefined || checkout === undefined || extra.length > 0) {
    console.error(usage);
    return exitCodes.invalid;
  }
  return sync(program, checkout);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`sync-position-types: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
