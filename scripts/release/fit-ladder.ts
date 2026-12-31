import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import {
  fitLadder,
  ladderConfirmationProblem,
  ladderCrossed,
  ladderFitLines,
  ladderPointText,
  ladderVerdict,
  mixedPairings,
  pairingSpecs,
  parseLadderPoints,
  type LadderPoint,
} from "./ladder";
import { absolutePath, invocationDir } from "./releases";

const usage = "usage: npm run fit:ladder -- [--confirm <points.tsv>] <points.tsv>...";

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

async function readPoints(file: string): Promise<readonly LadderPoint[]> {
  const points = parseLadderPoints(await readFile(file, "utf8"));
  if (typeof points === "string") {
    throw new Error(`${file}: ${points}`);
  }
  return points;
}

async function readAll(files: readonly string[]): Promise<readonly LadderPoint[]> {
  return (await Promise.all(files.map(readPoints))).flat();
}

function targetOf(point: LadderPoint): number {
  return pairingSpecs[point.pairing].targetElo;
}

function fit(points: readonly LadderPoint[], targetElo: number): number {
  points.forEach((point) => console.log(ladderPointText(point)));
  ladderFitLines(points, targetElo).forEach((line) => console.log(line));
  return ladderCrossed(points, targetElo) ? exitCodes.pass : exitCodes.fail;
}

function confirm(bracket: readonly LadderPoint[], point: LadderPoint): number {
  const target = pairingSpecs[point.pairing];
  const fitted = fitLadder(bracket);
  if (fitted.kind === "none") {
    throw new Error(`the bracket gives no fit: ${fitted.reason}`);
  }
  bracket.forEach((other) => console.log(ladderPointText(other)));
  console.log(`confirmation: ${ladderPointText(point)}`);
  const verdict = ladderVerdict(fitted.line, point, target);
  verdict.reasons.forEach((reason) => console.log(reason));
  if (verdict.pass) {
    console.log(`PASS: shallow share ${point.shallow}`);
    return exitCodes.pass;
  }
  console.log("MISS: the refit with the confirmation's point gives the next share to confirm on unused openings");
  ladderFitLines([...bracket, point], target.targetElo).forEach((line) => console.log(line));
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
    mixedPairings([...bracket, ...confirmation]) ??
    (values.confirm === undefined ? undefined : ladderConfirmationProblem(bracket, confirmation));
  if (problem !== undefined) {
    throw new Error(problem);
  }
  const [first] = bracket;
  if (first === undefined || pairingSpecs[first.pairing].reportOnly) {
    throw new Error("fit:ladder fits the club, casual and beginner pairings; beginnerAnchor is reported, never fitted");
  }
  const [point] = confirmation;
  return point === undefined ? fit(bracket, targetOf(first)) : confirm(bracket, point);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`fit-ladder: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
