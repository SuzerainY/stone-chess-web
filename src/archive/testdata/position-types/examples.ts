import type { BoardRole, TypeBoard, TypeExamples } from "@/archive/type-entry";
import type { TypeList } from "@/archive/type-list";
import { positionTypes2 } from "@/content/papers/position-types-list";

import { type FixtureAnswer, toolAnswers } from "./fixtures";

const fixtureHash = "0".repeat(64);
const fixtureCommit = "f".repeat(40);

function answerWith(type: string, skip: number): FixtureAnswer {
  const answers = toolAnswers.filter((answer) => answer.types.some((entry) => entry.name === type));
  const answer = answers[skip % answers.length];
  if (answer === undefined) {
    throw new Error(`no fixture has ${type}`);
  }
  return answer;
}

function answerWithout(type: string): FixtureAnswer {
  const answer = toolAnswers.find((candidate) => candidate.types.every((entry) => entry.name !== type));
  if (answer === undefined) {
    throw new Error(`every fixture has ${type}`);
  }
  return answer;
}

export function fixtureBoard(type: string, role: BoardRole, drawIndex: number): TypeBoard {
  const answer = role === "near-miss" ? answerWithout(type) : answerWith(type, role === "second" ? 1 : 0);
  const proof = answer.types.find((entry) => entry.name === type)?.proof;
  return {
    type,
    role,
    ...(role === "second" ? { branch: "fixture branch" } : {}),
    ...(role === "near-miss" ? { fails: positionTypes2.types.find((entry) => entry.name === type)?.rule.text } : {}),
    fen: answer.fen,
    game: { id: `fixture-${drawIndex}`, ply: drawIndex },
    seed: `fixture:${type}:${role}`,
    drawIndex,
    types: answer.types.map((entry) => entry.name),
    ...(proof === undefined ? {} : { proof }),
  };
}

function plannedRoles(list: TypeList, nearMisses: ReadonlySet<string>, seconds: ReadonlySet<string>) {
  return list.types.flatMap((type) => [
    { type: type.name, role: "member" as const },
    ...(seconds.has(type.name) ? [{ type: type.name, role: "second" as const }] : []),
    ...(nearMisses.has(type.name) ? [{ type: type.name, role: "near-miss" as const }] : []),
  ]);
}

export function fixtureExamples(
  nearMisses: readonly string[],
  seconds: readonly string[] = ["king-in-center", "thin-shield", "backward-pawn"],
): TypeExamples {
  const planned = plannedRoles(positionTypes2, new Set(nearMisses), new Set(seconds));
  return {
    list: positionTypes2.list,
    fingerprint: positionTypes2.fingerprint,
    corpusSha256: fixtureHash,
    gamesSha256: fixtureHash,
    seedPatterns: ["fixture:<type>:<role>"],
    drawCommit: fixtureCommit,
    boards: planned.map(({ type, role }, at) => fixtureBoard(type, role, at)),
  };
}
