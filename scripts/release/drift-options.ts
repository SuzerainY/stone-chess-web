import { fewestBracketGames, parseCount, parseNodeList } from "./bracket";
import { driftLevels, type DriftLevel } from "./drift";
import {
  defaultLadderGames,
  fewestLadderGames,
  isLadderPairing,
  ladderPairings,
  mostShallow,
  pairingSpecs,
  parseShallowList,
  type LadderPairing,
} from "./ladder";

export type DriftOptions = {
  readonly smoke?: string;
  readonly level?: string;
  readonly nodes?: string;
  readonly start?: string;
  readonly games?: string;
  readonly pairing?: string;
  readonly shallow?: string;
};

export type Bracket = {
  readonly level: DriftLevel;
  readonly nodes: readonly number[];
  readonly firstOpening: number;
  readonly pairs: number;
};

export type Ladder = {
  readonly pairing: LadderPairing;
  readonly shallow: readonly number[];
  readonly firstOpening: number;
  readonly pairs: number;
};

export type DriftMode =
  | { readonly kind: "release" }
  | { readonly kind: "smoke"; readonly pairs: number }
  | { readonly kind: "bracket"; readonly bracket: Bracket }
  | { readonly kind: "bracketSmoke"; readonly bracket: Bracket }
  | { readonly kind: "ladder"; readonly ladder: Ladder }
  | { readonly kind: "ladderSmoke"; readonly ladder: Ladder }
  | { readonly kind: "invalid"; readonly problem: string };

const bracketOptions = ["level", "nodes", "start", "games"] as const;

const ladderOptions = ["pairing", "shallow"] as const;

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

function ladder(options: DriftOptions, pairs: number): Ladder | string {
  const pairing = options.pairing;
  if (!isLadderPairing(pairing)) {
    return `--pairing takes ${ladderPairings.join(", ")}`;
  }
  const level = pairingSpecs[pairing].level;
  const shallow = parseShallowList(options.shallow ?? "", level);
  const firstOpening = parseCount(options.start ?? "1");
  if (shallow === undefined) {
    return (
      `--shallow takes distinct shares for ${level} from 0 to ${mostShallow(level)}, ` +
      "with at most two decimals, such as 0.15,0.35"
    );
  }
  if (firstOpening === undefined) {
    return "--start takes the first opening's number, from 1";
  }
  return { pairing, shallow, firstOpening, pairs };
}

function ladderPairs(options: DriftOptions): number | string {
  const games = parseCount(options.games ?? String(defaultLadderGames));
  return games !== undefined && games % 2 === 0 && games >= fewestLadderGames
    ? games / 2
    : `--games takes an even number of games, at least ${fewestLadderGames}`;
}

function ladderMode(options: DriftOptions): DriftMode {
  if (options.level !== undefined || options.nodes !== undefined) {
    return { kind: "invalid", problem: "--pairing plays the horizon levels, so it takes no --level or --nodes" };
  }
  const smoke = options.smoke !== undefined;
  const pairs = smoke ? smokePairs(options) : ladderPairs(options);
  const chosen = typeof pairs === "string" ? pairs : ladder(options, pairs);
  if (typeof chosen === "string") {
    return { kind: "invalid", problem: chosen };
  }
  return smoke ? { kind: "ladderSmoke", ladder: chosen } : { kind: "ladder", ladder: chosen };
}

export function driftMode(options: DriftOptions): DriftMode {
  if (ladderOptions.some((option) => options[option] !== undefined)) {
    return ladderMode(options);
  }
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
