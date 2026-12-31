import { describe, expect, test } from "vitest";

import type { SearchRequest } from "@/engine/engine";
import { legalMoves } from "@/game/moves";
import { extend, ruleEnd } from "@/game/rules";
import { levelStrengths } from "@/play/levels";
import type { StoneSearch } from "@/play/stone-move";

import { parsePosition } from "./level-uci";
import { defenderGo, endingStart, isWon, playEnding, resultText, wonEndings, type WonEnding } from "./won-endings";

function positionOf(request: SearchRequest) {
  return parsePosition(request.position.split(" ").slice(1)).line;
}

function recordingStone(choose: (request: SearchRequest) => number): {
  readonly search: StoneSearch;
  readonly requests: SearchRequest[];
} {
  const requests: SearchRequest[] = [];
  return {
    requests,
    search: (request) => {
      requests.push(request);
      const line = positionOf(request);
      const move = legalMoves(line.current)[choose(request)];
      return Promise.resolve(move === undefined ? { kind: "failed" } : { kind: "move", move, score: undefined });
    },
  };
}

function firstMove(): ReturnType<typeof recordingStone> {
  return recordingStone(() => 0);
}

function matingStone(): ReturnType<typeof recordingStone> {
  return recordingStone((request) => {
    const line = positionOf(request);
    const mate = legalMoves(line.current).findIndex((move) => extend(line, move).current.isCheckmate());
    return Math.max(0, mate);
  });
}

const mateInOne: WonEnding = { name: "rook", winner: "white", fen: "6k1/8/6K1/8/8/8/8/R7 w - - 0 1" };

describe("wonEndings", () => {
  test.each(wonEndings)("$name for $winner is a legal, unfinished game", (ending) => {
    expect(ruleEnd(endingStart(ending).line)).toBeUndefined();
  });

  test.each(wonEndings)("$name for $winner has a queen or rook against a bare king", (ending) => {
    const board = endingStart(ending).line.current.board;
    const loser = ending.winner === "white" ? "black" : "white";
    expect(board[loser].size()).toBe(1);
    expect(board.pieces(ending.winner, "queen").size() + board.pieces(ending.winner, "rook").size()).toBeGreaterThan(0);
  });

  test("gives each ending to both colours", () => {
    const names = new Set(wonEndings.map((ending) => ending.name));
    expect(names).toEqual(new Set(["queen", "rook", "queen and bishop", "queen and rook"]));
    for (const name of names) {
      const winners = wonEndings.filter((ending) => ending.name === name).map((ending) => ending.winner);
      expect(winners.sort()).toEqual(["black", "white"]);
    }
  });
});

describe("playEnding", () => {
  test("wins when the level mates", async () => {
    const result = await playEnding("club", levelStrengths.club, mateInOne, {
      attacker: matingStone().search,
      defender: firstMove().search,
    });
    expect(result.end).toEqual({ reason: "checkmate", winner: "white" });
    expect(result.plies).toBe(1);
    expect(isWon(result)).toBe(true);
    expect(resultText(result)).toBe("club, rook for white: won, checkmate after 1 plies");
  });

  test("is not won when the level only shuffles, and ends by a draw rule", async () => {
    const result = await playEnding("strongClub", levelStrengths.strongClub, mateInOne, {
      attacker: firstMove().search,
      defender: firstMove().search,
    });
    expect(result.end.winner).toBeUndefined();
    expect(isWon(result)).toBe(false);
    expect(resultText(result)).toMatch(/^strongClub, rook for white: NOT WON, /);
  });

  test("asks the level for the winner's moves and the defender for the bare king's", async () => {
    const attacker = matingStone();
    const defender = firstMove();
    const ending: WonEnding = { name: "rook", winner: "white", fen: "6k1/8/5K2/8/8/8/8/R7 b - - 0 1" };
    await playEnding("strongClub", levelStrengths.strongClub, ending, {
      attacker: attacker.search,
      defender: defender.search,
    });
    expect(defender.requests[0]).toMatchObject({ go: defenderGo, rootTurn: "black" });
    expect(attacker.requests[0]).toMatchObject({ go: "go nodes 50000", rootTurn: "white" });
  });

  test("fails when a player answers no move", async () => {
    const none: StoneSearch = () => Promise.resolve({ kind: "failed" });
    await expect(
      playEnding("club", levelStrengths.club, mateInOne, { attacker: none, defender: none }),
    ).rejects.toThrow("rook for white, ply 1: no legal move (failed)");
  });
});
