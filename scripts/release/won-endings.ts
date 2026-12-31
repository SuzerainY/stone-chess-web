import type { Color, NormalMove } from "chessops/types";

import { positionCommand } from "@/engine/uci";
import { extend, ruleEnd, type RuleEnd } from "@/game/rules";
import type { HorizonGame } from "@/play/horizon-pick";
import type { BelowFullLevelId, Strength } from "@/play/levels";
import { seededRandom } from "@/play/random";
import { levelMove, type StoneChoice, type StoneSearch } from "@/play/stone-move";

import { levelSeed, parsePosition } from "./level-uci";

export type WonEnding = { readonly name: string; readonly winner: Color; readonly fen: string };

export type EndingPlayers = { readonly attacker: StoneSearch; readonly defender: StoneSearch };

export type EndingResult = {
  readonly level: BelowFullLevelId;
  readonly ending: WonEnding;
  readonly end: RuleEnd;
  readonly plies: number;
};

export const defenderGo = "go nodes 10000";

export const wonEndings: readonly WonEnding[] = [
  { name: "queen", winner: "white", fen: "8/8/8/4k3/8/8/8/1Q2K3 w - - 0 1" },
  { name: "queen", winner: "black", fen: "1q2k3/8/8/8/4K3/8/8/8 b - - 0 1" },
  { name: "rook", winner: "white", fen: "8/8/8/3k4/8/8/8/R3K3 w - - 0 1" },
  { name: "rook", winner: "black", fen: "r3k3/8/8/8/3K4/8/8/8 b - - 0 1" },
  { name: "queen and bishop", winner: "white", fen: "8/8/2K5/8/6k1/8/6Q1/6B1 b - - 0 1" },
  { name: "queen and bishop", winner: "black", fen: "6b1/6q1/8/6K1/8/2k5/8/8 w - - 0 1" },
  { name: "queen and rook", winner: "white", fen: "1R6/3Q4/4K3/6k1/8/8/8/8 b - - 0 1" },
  { name: "queen and rook", winner: "black", fen: "8/8/8/8/6K1/4k3/3q4/1r6 w - - 0 1" },
];

export function endingStart(ending: WonEnding): HorizonGame {
  return parsePosition(["fen", ...ending.fen.split(" ")]);
}

function defenderMove(game: HorizonGame, defender: StoneSearch): Promise<StoneChoice> {
  return defender({
    position: positionCommand(game.startFen, game.moves),
    go: defenderGo,
    rootTurn: game.line.current.turn,
  });
}

async function nextMove(game: HorizonGame, ending: WonEnding, strength: Strength, players: EndingPlayers) {
  const choice =
    game.line.current.turn === ending.winner
      ? await levelMove(game, strength, undefined, players.attacker, seededRandom(levelSeed(game)), 0)
      : await defenderMove(game, players.defender);
  if (choice.kind !== "move" || !game.line.current.isLegal(choice.move)) {
    throw new Error(`${ending.name} for ${ending.winner}, ply ${game.moves.length + 1}: no legal move (${choice.kind})`);
  }
  return choice.move;
}

function played(game: HorizonGame, move: NormalMove): HorizonGame {
  return { ...game, moves: [...game.moves, move], line: extend(game.line, move) };
}

export async function playEnding(
  level: BelowFullLevelId,
  strength: Strength,
  ending: WonEnding,
  players: EndingPlayers,
): Promise<EndingResult> {
  let game = endingStart(ending);
  let end = ruleEnd(game.line);
  while (end === undefined) {
    game = played(game, await nextMove(game, ending, strength, players));
    end = ruleEnd(game.line);
  }
  return { level, ending, end, plies: game.moves.length };
}

export function isWon(result: EndingResult): boolean {
  return result.end.reason === "checkmate" && result.end.winner === result.ending.winner;
}

export function resultText(result: EndingResult): string {
  const { level, ending, end, plies } = result;
  const verdict = isWon(result) ? "won" : "NOT WON";
  return `${level}, ${ending.name} for ${ending.winner}: ${verdict}, ${end.reason} after ${plies} plies`;
}
