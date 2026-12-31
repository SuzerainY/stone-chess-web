import type { NormalMove } from "chessops/types";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";
import { legalMoves } from "@/game/moves";

import type { Clock } from "./clock";
import { conversionGo, convertsNow } from "./conversion";
import { lineOf, movesOf, startFen, type PlayGame } from "./game";
import { pickByHorizon, type HorizonGame } from "./horizon-pick";
import { levelStrengths, type Strength } from "./levels";
import { openingMove, tableCandidates, type TablePositions } from "./opening-variety";
import { goCommand } from "./search-request";

export type StoneChoice =
  | { readonly kind: "move"; readonly move: NormalMove }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed" };

export type StoneSearch = (request: SearchRequest) => Promise<SearchOutcome>;

const cancelled: Promise<SearchOutcome> = Promise.resolve({ kind: "cancelled" });

export function searchWhile(isCurrent: () => boolean, search: StoneSearch): StoneSearch {
  return (request) => (isCurrent() ? search(request) : cancelled);
}

function searchedMove(game: HorizonGame, go: string, search: StoneSearch): Promise<StoneChoice> {
  return search({ position: positionCommand(game.startFen, game.moves), go, rootTurn: game.line.current.turn });
}

async function convert(game: HorizonGame, search: StoneSearch): Promise<StoneChoice> {
  const [only, ...rest] = legalMoves(game.line.current);
  if (only !== undefined && rest.length === 0) {
    return { kind: "move", move: only };
  }
  const outcome = await searchedMove(game, conversionGo, search);
  return outcome.kind === "move" ? { kind: "move", move: outcome.move } : { kind: outcome.kind };
}

export function levelMove(
  game: HorizonGame,
  strength: Strength,
  clock: Clock | undefined,
  search: StoneSearch,
  random: () => number,
  now: number,
): Promise<StoneChoice> {
  if (convertsNow(strength, game.line)) {
    return convert(game, search);
  }
  switch (strength.kind) {
    case "nodeLimit":
    case "full":
      return searchedMove(game, goCommand(strength, clock, now), search);
    case "horizon":
      return pickByHorizon(game, strength, search, random);
  }
}

export function strengthMove(
  game: PlayGame,
  strength: Strength,
  search: StoneSearch,
  random: () => number,
  now: number,
): Promise<StoneChoice> {
  const played = { startFen: startFen(game), moves: movesOf(game), line: lineOf(game) };
  return levelMove(played, strength, game.clock, search, random, now);
}

export function chooseStoneMove(
  game: PlayGame,
  positions: TablePositions,
  search: StoneSearch,
  random: () => number,
  now: number,
): Promise<StoneChoice> {
  const level = game.settings.level;
  const opening = openingMove(tableCandidates(positions, lineOf(game).current, level), random);
  if (opening !== undefined) {
    return Promise.resolve({ kind: "move", move: opening });
  }
  return strengthMove(game, levelStrengths[level], search, random, now);
}
