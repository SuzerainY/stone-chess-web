import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import {
  confirmationProblem,
  confirmationVerdict,
  fitLine,
  fitReport,
  mixedPoints,
  parsePoints,
  pointText,
  type BracketPoint,
} from "./bracket";
import { absolutePath, invocationDir } from "./releases";

const usage = "usage: npm run fit:drift -- [--confirm <points.tsv>] <points.tsv>...";

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

async function readPoints(file: string): Promise<readonly BracketPoint[]> {
  const points = parsePoints(await readFile(file, "utf8"));
  if (typeof points === "string") {
    throw new Error(`${file}: ${points}`);
  }
  return points;
}

async function readAll(files: readonly string[]): Promise<readonly BracketPoint[]> {
  return (await Promise.all(files.map(readPoints))).flat();
}

function fit(points: readonly BracketPoint[]): number {
  points.forEach((point) => console.log(pointText(point)));
  const report = fitReport(points);
  report.lines.forEach((line) => console.log(line));
  return report.crossed ? exitCodes.pass : exitCodes.fail;
}

function confirm(bracket: readonly BracketPoint[], point: BracketPoint): number {
  const line = fitLine(bracket);
  if (line.kind === "none") {
    throw new Error(`the bracket gives no fit: ${line.reason}`);
  }
  bracket.forEach((other) => console.log(pointText(other)));
  console.log(`confirmation: ${pointText(point)}`);
  const verdict = confirmationVerdict(line, point);
  verdict.reasons.forEach((reason) => console.log(reason));
  if (verdict.pass) {
    console.log(`PASS: ${point.nodes} nodes`);
    return exitCodes.pass;
  }
  console.log("MISS: the refit with the confirmation's point gives the next N to confirm on unused openings");
  fitReport([...bracket, point]).lines.forEach((text) => console.log(text));
  return exitCodes.fail;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({ options: { confirm: { type: "string" } }, allowPositionals: true });
  if (positionals.length === 0) {
    console.error(usage);
    return exitCodes.invalid;
  }
  const path = (argument: string) => absolutePath(argument, invocationDir());
  const bracket = await readAll(positionals.map(path));
  const confirmation = values.confirm === undefined ? [] : await readPoints(path(values.confirm));
  const problem =
    mixedPoints([...bracket, ...confirmation]) ??
    (values.confirm === undefined ? undefined : confirmationProblem(bracket, confirmation));
  if (problem !== undefined) {
    throw new Error(problem);
  }
  const [point] = confirmation;
  return point === undefined ? fit(bracket) : confirm(bracket, point);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`fit-drift: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
