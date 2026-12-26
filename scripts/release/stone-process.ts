import { spawn } from "node:child_process";

import type { Color } from "chessops/types";

import type { Score } from "@/engine/score";
import { parseEngineLine, type EngineLine } from "@/engine/uci";
import { appendChunk } from "@/lichess/ndjson";

export type UciEngine = {
  readonly name: string;
  readonly setOption: (command: string) => Promise<void>;
  readonly newGame: () => Promise<void>;
  readonly search: (position: string, go: string) => Promise<SearchLines>;
  readonly close: () => Promise<void>;
};

export type SearchLines = { readonly info: readonly string[]; readonly bestmove: string };

export type SpinRange = { readonly min: number; readonly max: number };

type Waiter = {
  readonly done: (line: string) => boolean;
  readonly lines: string[];
  readonly resolve: (lines: readonly string[]) => void;
  readonly reject: (error: Error) => void;
  readonly timer: NodeJS.Timeout;
};

export const answerTimeoutMs = 60_000;

const stderrTailBytes = 4096;

const optionPattern = /^option name (.+?) type (\S+)(.*)$/;
const setOptionPattern = /^setoption name (.+?) value (\S+)$/;

function spinRange(rest: string): SpinRange | undefined {
  const min = /\bmin (-?\d+)/.exec(rest)?.[1];
  const max = /\bmax (-?\d+)/.exec(rest)?.[1];
  return min === undefined || max === undefined ? undefined : { min: Number(min), max: Number(max) };
}

export function advertisedOptions(lines: readonly string[]): ReadonlyMap<string, SpinRange | undefined> {
  const options = new Map<string, SpinRange | undefined>();
  for (const match of lines.map((line) => optionPattern.exec(line))) {
    if (match?.[1] !== undefined && match[2] !== undefined) {
      options.set(match[1].toLowerCase(), match[2] === "spin" ? spinRange(match[3] ?? "") : undefined);
    }
  }
  return options;
}

export function optionProblem(
  command: string,
  options: ReadonlyMap<string, SpinRange | undefined>,
): string | undefined {
  const match = setOptionPattern.exec(command);
  const name = match?.[1]?.toLowerCase();
  if (name === undefined || !options.has(name)) {
    return `the engine does not offer the option in ${JSON.stringify(command)}`;
  }
  const range = options.get(name);
  const value = Number(match?.[2]);
  const inRange = range !== undefined && Number.isInteger(value) && value >= range.min && value <= range.max;
  return inRange ? undefined : `${JSON.stringify(command)} is not an integer within the engine's range`;
}

type ScoredLine = Extract<EngineLine, { readonly kind: "info" }>;

const boundPattern = /\b(?:lowerbound|upperbound)\b/;

function isScored(line: EngineLine): line is ScoredLine {
  return line.kind === "info";
}

export function finalScore(info: readonly string[]): Score | undefined {
  const exact = info.filter((line) => !boundPattern.test(line)).map((line) => parseEngineLine(line, "white"));
  return exact.findLast(isScored)?.score;
}

export function siteScore(info: readonly string[], rootTurn: Color): Score | undefined {
  return info.map((line) => parseEngineLine(line, rootTurn)).findLast(isScored)?.score;
}

export function engineName(lines: readonly string[]): string | undefined {
  return lines.find((line) => line.startsWith("id name "))?.slice("id name ".length);
}

export async function startUci(
  command: string,
  args: readonly string[],
  timeoutMs: number = answerTimeoutMs,
): Promise<UciEngine> {
  const child = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });
  let rest = "";
  let stderr = "";
  let waiter: Waiter | undefined;
  let failure: Error | undefined;

  function fail(error: Error) {
    failure ??= error;
    const current = waiter;
    waiter = undefined;
    if (current !== undefined) {
      clearTimeout(current.timer);
      current.reject(failure);
    }
    child.kill();
  }

  function receive(line: string) {
    const current = waiter;
    if (current === undefined) {
      fail(new Error(`${command}: unexpected line ${JSON.stringify(line)}`));
      return;
    }
    current.lines.push(line);
    if (current.done(line)) {
      waiter = undefined;
      clearTimeout(current.timer);
      current.resolve(current.lines);
    }
  }

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    const split = appendChunk(rest, chunk);
    rest = split.rest;
    split.lines.forEach(receive);
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-stderrTailBytes);
  });
  child.on("error", (error) => fail(new Error(`${command}: ${error.message}`)));
  child.on("exit", (code, signal) =>
    fail(new Error(`${command} exited (${signal ?? `code ${code}`}): ${JSON.stringify(stderr)}`)),
  );
  child.stdin.on("error", (error) => fail(new Error(`${command}: write: ${error.message}`)));

  function request(
    commands: readonly string[],
    done: (line: string) => boolean,
    limitMs: number = timeoutMs,
  ): Promise<readonly string[]> {
    if (failure !== undefined) {
      return Promise.reject(failure);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => fail(new Error(`${command}: no answer to ${JSON.stringify(commands.at(-1))} in ${limitMs} ms`)),
        limitMs,
      );
      waiter = { done, lines: [], resolve, reject, timer };
      child.stdin.write(commands.map((line) => `${line}\n`).join(""));
    });
  }

  const isReady = (commands: readonly string[]) => request([...commands, "isready"], (line) => line === "readyok");
  const handshake = await request(["uci"], (line) => line === "uciok", answerTimeoutMs);
  const options = advertisedOptions(handshake);
  const name = engineName(handshake);
  if (name === undefined) {
    const error = new Error(`${command}: no "id name" before uciok`);
    fail(error);
    throw error;
  }

  return {
    name,
    async setOption(option) {
      const problem = optionProblem(option, options);
      if (problem !== undefined) {
        throw new Error(`${command}: ${problem}`);
      }
      await isReady([option]);
    },
    async newGame() {
      await isReady(["ucinewgame"]);
    },
    async search(position, go) {
      const lines = await request([position, go], (line) => line.startsWith("bestmove"));
      return { info: lines.slice(0, -1), bestmove: lines.at(-1) ?? "" };
    },
    async close() {
      if (failure !== undefined) {
        return;
      }
      const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
      const timer = setTimeout(() => child.kill(), timeoutMs);
      child.stdin.end("quit\n");
      await exited;
      clearTimeout(timer);
    },
  };
}
