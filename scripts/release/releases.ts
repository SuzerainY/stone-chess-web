import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { desktopHashMb, startupCommands } from "@/engine/options";
import pin from "@/engine/pin.json";

import { startUci, type UciEngine } from "./stone-process";

export type Release = { readonly tag: string; readonly benchNodes: number };

export const referenceRelease: Release = { tag: "v0.3.0", benchNodes: 3_182_378 };

export const pinnedRelease: Release = { tag: pin.tag, benchNodes: pin.benchNodes };

const buildScript = fileURLToPath(new URL("../build-stone.sh", import.meta.url));

export function absolutePath(path: string, base: string): string {
  return resolve(base, path).replaceAll("\\", "/");
}

export function invocationDir(): string {
  return process.env.INIT_CWD ?? process.cwd();
}

export function stoneName(tag: string): string {
  return `Stone ${tag.replace(/^v/, "")}`;
}

export function buildStone(release: Release, workDir: string): Promise<string> {
  const child = spawn("sh", [buildScript, release.tag, String(release.benchNodes), workDir], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  let output = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    output += chunk;
  });
  return new Promise((resolve, reject) => {
    child.on("error", (error) => reject(new Error(`build-stone.sh ${release.tag}: ${error.message}`)));
    child.on("close", (code) => {
      const path = output.trim().split("\n").at(-1);
      if (code === 0 && path !== undefined && path !== "") {
        resolve(path);
        return;
      }
      reject(new Error(`build-stone.sh ${release.tag} failed with code ${code}`));
    });
  });
}

export async function startStone(
  release: Release,
  command: string,
  args: readonly string[] = [],
  options: readonly string[] = startupCommands(desktopHashMb),
): Promise<UciEngine> {
  const engine = await startUci(command, args);
  const expected = stoneName(release.tag);
  if (engine.name !== expected) {
    await engine.close();
    throw new Error(`${command} is ${JSON.stringify(engine.name)}, not ${JSON.stringify(expected)}`);
  }
  for (const option of options) {
    await engine.setOption(option);
  }
  return engine;
}
