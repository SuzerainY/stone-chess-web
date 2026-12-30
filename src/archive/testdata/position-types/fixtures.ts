import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { TypeProof } from "@/archive/type-proof";

export type FixtureType = { readonly name: string; readonly context: boolean; readonly proof: TypeProof };

export type FixtureAnswer = { readonly fen: string; readonly types: readonly FixtureType[] };

const folder = join(process.cwd(), "src", "archive", "testdata", "position-types");

export function fixtureText(file: string): string {
  return readFileSync(join(folder, file), "utf8");
}

export const toolAnswers: readonly FixtureAnswer[] = fixtureText("proofs.jsonl")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line) as FixtureAnswer);

export const toolProofLines: ReadonlyMap<string, readonly string[]> = new Map(
  fixtureText("proofs.txt")
    .trim()
    .split("\n")
    .slice(1)
    .reduce<[string, string[]][]>((answers, line) => {
      const last = answers.at(-1);
      if (line.startsWith("  ") && last !== undefined) {
        last[1].push(line);
      } else {
        answers.push([line, []]);
      }
      return answers;
    }, []),
);

export function fixtureProof(type: string): { readonly fen: string; readonly proof: TypeProof } {
  const answer = toolAnswers.find((candidate) => candidate.types.some((entry) => entry.name === type));
  const proof = answer?.types.find((entry) => entry.name === type)?.proof;
  if (answer === undefined || proof === undefined) {
    throw new Error(`no fixture has ${type}`);
  }
  return { fen: answer.fen, proof };
}
