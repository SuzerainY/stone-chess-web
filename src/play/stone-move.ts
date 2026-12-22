import type { NormalMove } from "chessops/types";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";
import { positionCommand } from "@/engine/uci";

import { lineOf, movesOf, startFen, type PlayGame } from "./game";
import { pickByHorizon } from "./horizon-pick";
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

export function strengthMove(
  game: PlayGame,
  strength: Strength,
  search: StoneSearch,
  random: () => number,
  now: number,
): Promise<StoneChoice> {
  switch (strength.kind) {
    case "nodeLimit":
    case "full":
      return search({
        position: positionCommand(startFen(game), movesOf(game)),
        go: goCommand(strength, game.clock, now),
        rootTurn: game.settings.stoneColor,
      });
    case "horizon":
      return pickByHorizon(
        { startFen: startFen(game), moves: movesOf(game), line: lineOf(game) },
        strength,
        search,
        random,
      );
  }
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
