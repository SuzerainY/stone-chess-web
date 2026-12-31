import { parseArgs } from "node:util";

import { makeUci } from "chessops/util";

import { parseEngineLine } from "@/engine/uci";
import { isKeyOf } from "@/lichess/json";
import type { HorizonShare, NonEmpty } from "@/play/horizon";
import type { HorizonGame } from "@/play/horizon-pick";
import { belowFullLevels, levelStrengths, type BelowFullLevelId, type Strength } from "@/play/levels";
import { seededRandom } from "@/play/random";
import { levelMove, type StoneSearch } from "@/play/stone-move";

import { parseCount } from "./bracket";
import { parseGameTokens } from "./positions";
import { siteScore, type UciEngine } from "./stone-process";

export type LevelEngineArgs = {
  readonly level: BelowFullLevelId;
  readonly strength: Strength;
  readonly stone: string;
};

export type Handled = "quit" | undefined;

export type LevelEngine = { readonly handle: (line: string) => Promise<Handled> };

type Command = "uci" | "isready" | "ucinewgame" | "position" | "go" | "quit";

type Handler = (tokens: readonly string[]) => Promise<Handled>;

const fnvOffset = 0x811c9dc5;
const fnvPrime = 0x01000193;

const shareSumTolerance = 1e-9;

const sharePattern = /^(\d+):(\d+(?:\.\d+)?)$/;

const carryOn: Promise<Handled> = Promise.resolve(undefined);

const stop: Promise<Handled> = Promise.resolve("quit");

function parseShare(text: string): HorizonShare | undefined {
  const match = sharePattern.exec(text);
  return match?.[1] === undefined || match[2] === undefined
    ? undefined
    : { horizon: Number(match[1]), share: Number(match[2]) };
}

function isShareList(shares: readonly HorizonShare[]): boolean {
  const total = shares.reduce((sum, entry) => sum + entry.share, 0);
  const distinct = new Set(shares.map((entry) => entry.horizon)).size === shares.length;
  return distinct && shares.every((entry) => entry.share > 0) && Math.abs(total - 1) <= shareSumTolerance;
}

export function parseShares(text: string): NonEmpty<HorizonShare> | undefined {
  const parsed = text.split(",").map(parseShare);
  const [first, ...rest] = parsed.filter((entry): entry is HorizonShare => entry !== undefined);
  return first === undefined || rest.length + 1 !== parsed.length || !isShareList([first, ...rest])
    ? undefined
    : [first, ...rest];
}

type Tuning = { readonly shares: unknown; readonly nodes: unknown };

function sharesStrength(level: BelowFullLevelId, text: unknown): Strength | undefined {
  const strength = levelStrengths[level];
  const shares = typeof text === "string" ? parseShares(text) : undefined;
  return strength.kind === "horizon" && shares !== undefined ? { ...strength, shares } : undefined;
}

function nodesStrength(text: unknown): Strength | undefined {
  const nodes = typeof text === "string" ? parseCount(text) : undefined;
  return nodes === undefined ? undefined : { kind: "nodeLimit", nodes };
}

function strengthWith(level: BelowFullLevelId, tuning: Tuning): Strength | undefined {
  if (tuning.shares !== undefined) {
    return tuning.nodes === undefined ? sharesStrength(level, tuning.shares) : undefined;
  }
  return tuning.nodes === undefined ? levelStrengths[level] : nodesStrength(tuning.nodes);
}

function isBelowFull(level: unknown): level is BelowFullLevelId {
  return belowFullLevels.some((name) => name === level);
}

export function levelEngineArgs(args: readonly string[]): LevelEngineArgs | undefined {
  const { values, positionals } = parseArgs({
    args: [...args],
    options: {
      level: { type: "string" },
      stone: { type: "string" },
      shares: { type: "string" },
      nodes: { type: "string" },
    },
    allowPositionals: true,
    strict: false,
  });
  const { level, stone } = values;
  if (!isBelowFull(level)) {
    return undefined;
  }
  const strength = strengthWith(level, { shares: values.shares, nodes: values.nodes });
  return strength !== undefined && positionals.length === 0 && typeof stone === "string" && stone !== ""
    ? { level, strength, stone }
    : undefined;
}

export function levelSeed(game: HorizonGame): number {
  const text = [game.startFen, ...game.moves.map(makeUci)].join(" ");
  let hash = fnvOffset;
  for (let at = 0; at < text.length; at++) {
    hash = Math.imul(hash ^ text.charCodeAt(at), fnvPrime) >>> 0;
  }
  return hash;
}

export function stoneSearch(stone: UciEngine): StoneSearch {
  return async (request) => {
    const lines = await stone.search(request.position, request.go);
    const best = parseEngineLine(lines.bestmove, request.rootTurn);
    return best.kind === "bestmove" && best.move !== undefined
      ? { kind: "move", move: best.move, score: siteScore(lines.info, request.rootTurn) }
      : { kind: "failed" };
  };
}

export function parsePosition(tokens: readonly string[]): HorizonGame {
  const parsed = parseGameTokens(tokens);
  if (parsed.kind === "error") {
    throw new Error(`position ${tokens.join(" ")}: ${parsed.problem}`);
  }
  const { fen, moves, line } = parsed.game;
  return { startFen: fen, moves, line };
}

export function createLevelEngine(
  level: BelowFullLevelId,
  strength: Strength,
  stone: UciEngine,
  write: (line: string) => void,
): LevelEngine {
  let game = parsePosition(["startpos"]);
  const search = stoneSearch(stone);

  async function play(): Promise<Handled> {
    const choice = await levelMove(game, strength, undefined, search, seededRandom(levelSeed(game)), 0);
    if (choice.kind !== "move") {
      throw new Error(`${level}: Stone's search ${choice.kind}`);
    }
    write(`bestmove ${makeUci(choice.move)}`);
    return undefined;
  }

  const handlers: Readonly<Record<Command, Handler>> = {
    uci: () => {
      write(`id name Stone ${level}`);
      write("uciok");
      return carryOn;
    },
    isready: () => {
      write("readyok");
      return carryOn;
    },
    ucinewgame: () => stone.newGame().then(() => undefined),
    position: (tokens) => {
      game = parsePosition(tokens);
      return carryOn;
    },
    go: play,
    quit: () => stop,
  };

  return {
    handle(line) {
      const [command, ...tokens] = line.trim().split(/\s+/);
      return isKeyOf(handlers, command) ? handlers[command](tokens) : carryOn;
    },
  };
}

export async function serve(engine: LevelEngine, lines: AsyncIterable<string>): Promise<void> {
  for await (const line of lines) {
    if ((await engine.handle(line)) === "quit") {
      return;
    }
  }
}
