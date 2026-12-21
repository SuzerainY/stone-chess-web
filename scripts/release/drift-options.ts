import { fewestBracketGames, parseCount, parseNodeList } from "./bracket";
import { driftLevels, type DriftLevel } from "./drift";

export type DriftOptions = {
  readonly smoke?: string;
  readonly level?: string;
  readonly nodes?: string;
  readonly start?: string;
  readonly games?: string;
};

export type Bracket = {
  readonly level: DriftLevel;
  readonly nodes: readonly number[];
  readonly firstOpening: number;
  readonly pairs: number;
};

export type DriftMode =
  | { readonly kind: "release" }
  | { readonly kind: "smoke"; readonly pairs: number }
  | { readonly kind: "bracket"; readonly bracket: Bracket }
  | { readonly kind: "bracketSmoke"; readonly bracket: Bracket }
  | { readonly kind: "invalid"; readonly problem: string };

const bracketOptions = ["level", "nodes", "start", "games"] as const;

function bracket(options: DriftOptions, pairs: number): Bracket | string {
  const level = driftLevels.find((name) => name === options.level);
  const nodes = parseNodeList(options.nodes ?? "");
  const firstOpening = parseCount(options.start ?? "1");
  if (level === undefined) {
    return `--level takes ${driftLevels.join(" or ")}`;
  }
  if (nodes === undefined) {
    return "--nodes takes distinct node limits, comma-separated, such as 217,260,320";
  }
  if (firstOpening === undefined) {
    return "--start takes the first opening's number, from 1";
  }
  return { level, nodes, firstOpening, pairs };
}

function smokePairs(options: DriftOptions): number | string {
  const pairs = parseCount(options.smoke ?? "");
  if (pairs === undefined) {
    return "--smoke takes a number of pairs";
  }
  return options.games === undefined ? pairs : "--smoke plays its own number of pairs, so it takes no --games";
}

function bracketPairs(options: DriftOptions): number | string {
  const games = parseCount(options.games ?? String(fewestBracketGames));
  return games !== undefined && games % 2 === 0 && games >= fewestBracketGames
    ? games / 2
    : `--games takes an even number of games, at least ${fewestBracketGames}`;
}

export function driftMode(options: DriftOptions): DriftMode {
  const bracketMode = bracketOptions.some((option) => options[option] !== undefined);
  const smoke = options.smoke !== undefined;
  if (!bracketMode) {
    const pairs = smoke ? smokePairs(options) : 0;
    if (typeof pairs === "string") {
      return { kind: "invalid", problem: pairs };
    }
    return smoke ? { kind: "smoke", pairs } : { kind: "release" };
  }
  const pairs = smoke ? smokePairs(options) : bracketPairs(options);
  const chosen = typeof pairs === "string" ? pairs : bracket(options, pairs);
  if (typeof chosen === "string") {
    return { kind: "invalid", problem: chosen };
  }
  return smoke ? { kind: "bracketSmoke", bracket: chosen } : { kind: "bracket", bracket: chosen };
}
