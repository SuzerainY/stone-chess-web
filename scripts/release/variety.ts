import { levelStrengths, type LevelId } from "@/play/levels";
import { inOpening, varietyFor } from "@/play/opening-variety";

import { noteMark, parseGameTokens, setLines, type SetGame, type SetProblem } from "./positions";

export type VarietyGroup = "full" | "club";

export type VarietyLine = {
  readonly line: number;
  readonly group: VarietyGroup;
  readonly note: string;
  readonly game: SetGame;
};

export type VarietyProblem = SetProblem | "group" | "note" | "notOpening";

export type ParsedVariety =
  | { readonly kind: "ok"; readonly lines: readonly VarietyLine[] }
  | { readonly kind: "error"; readonly line: number; readonly problem: VarietyProblem };

export const groupLevels: Readonly<Record<VarietyGroup, readonly LevelId[]>> = {
  full: ["full"],
  club: ["club", "strongClub"],
};

const notePrefix = `${noteMark} `;

function isGroup(value: string | undefined): value is VarietyGroup {
  return value === "full" || value === "club";
}

function opensEveryLevel(group: VarietyGroup, game: SetGame): boolean {
  return groupLevels[group].every((level) => inOpening(game.line.current, varietyFor(levelStrengths[level])));
}

type ParsedVarietyLine =
  | { readonly kind: "ok"; readonly line: VarietyLine }
  | { readonly kind: "error"; readonly problem: VarietyProblem };

export function parseVarietyLine(line: number, source: string, note: string | undefined): ParsedVarietyLine {
  const [group, ...rest] = source.trim().split(/\s+/);
  if (!isGroup(group)) {
    return { kind: "error", problem: "group" };
  }
  if (note === undefined) {
    return { kind: "error", problem: "note" };
  }
  const parsed = parseGameTokens(rest);
  if (parsed.kind === "error") {
    return parsed;
  }
  if (!opensEveryLevel(group, parsed.game)) {
    return { kind: "error", problem: "notOpening" };
  }
  return { kind: "ok", line: { line, group, note, game: parsed.game } };
}

export function parseVariety(text: string): ParsedVariety {
  const lines: VarietyLine[] = [];
  let note: string | undefined;
  for (const [index, source] of setLines(text).entries()) {
    if (source.startsWith(noteMark)) {
      note = source.startsWith(notePrefix) ? source.slice(notePrefix.length) : undefined;
      continue;
    }
    const parsed = parseVarietyLine(index + 1, source, note);
    if (parsed.kind === "error") {
      return { kind: "error", line: index + 1, problem: parsed.problem };
    }
    lines.push(parsed.line);
    note = undefined;
  }
  return { kind: "ok", lines };
}
