import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal, type NormalMove } from "chessops/types";
import { describe, expect, test } from "vitest";

import { nodesAlong } from "@/game/tree";

import {
  canOfferDraw,
  flag,
  isPlayerTurn,
  isStoneTurn,
  lineOf,
  newGame,
  offerDraw,
  playPlayerMove,
  playStoneMove,
  resign,
  startFen,
  takeBack,
  takebackPlies,
  type PlayGame,
  type PlaySettings,
} from "./game";

const stoneBlack: PlaySettings = { stoneColor: "black", level: "club", control: "3+2" };
const stoneWhite: PlaySettings = { stoneColor: "white", level: "full", control: "unlimited" };

function move(game: PlayGame, san: string): NormalMove {
  const parsed = parseSan(lineOf(game).current, san);
  if (parsed === undefined || !isNormal(parsed)) {
    throw new Error(`illegal test move ${san}`);
  }
  return parsed;
}

function alternate(game: PlayGame, moves: readonly string[], now = 0): PlayGame {
  return moves.reduce((current, san) => {
    const played = move(current, san);
    return isStoneTurn(current, lineOf(current))
      ? playStoneMove(current, played, { kind: "cp", cp: 0 }, now)
      : playPlayerMove(current, played, now);
  }, game);
}

function sans(game: PlayGame): string[] {
  return nodesAlong(game.tree, game.path).map((node) => node.san);
}

describe("a new game", () => {
  test("starts from the given position with the clock of its control", () => {
    const game = newGame(stoneBlack, Chess.default(), 0);
    expect(startFen(game)).toBe(INITIAL_FEN);
    expect(game.clock?.remaining).toEqual({ white: 180_000, black: 180_000 });
    expect(isPlayerTurn(game, lineOf(game))).toBe(true);
  });

  test("has no clock when Unlimited, and Stone moves first as White", () => {
    const game = newGame(stoneWhite, Chess.default(), 0);
    expect(game.clock).toBeUndefined();
    expect(isStoneTurn(game, lineOf(game))).toBe(true);
  });
});

describe("moves", () => {
  test("record each move in SAN and keep Stone's latest score", () => {
    const afterE4 = playPlayerMove(newGame(stoneBlack, Chess.default(), 0), move(newGame(stoneBlack, Chess.default(), 0), "e4"), 0);
    const game = playStoneMove(afterE4, move(afterE4, "c5"), { kind: "cp", cp: -25 }, 1_000);
    expect(sans(game)).toEqual(["e4", "c5"]);
    expect(game.stoneScore).toEqual({ kind: "cp", cp: -25 });
  });

  test("end the game at checkmate and stop the clock", () => {
    const game = alternate(newGame(stoneBlack, Chess.default(), 0), ["f3", "e5", "g4", "Qh4#"], 0);
    expect(game.end).toEqual({ reason: "checkmate", winner: "black" });
    expect(game.clock?.running).toBeUndefined();
  });

  test("end the game by threefold repetition", () => {
    const shuffle = ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"];
    expect(alternate(newGame(stoneBlack, Chess.default(), 0), shuffle).end).toEqual({
      reason: "threefold",
      winner: undefined,
    });
  });

  test("lose on time instead of moving once the mover's time has run out", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"], 0);
    const late = playStoneMove(afterE4, move(afterE4, "e5"), undefined, 180_000);
    expect(late.end).toEqual({ reason: "timeout", winner: "white" });
    expect(sans(late)).toEqual(["e4"]);
  });
});

describe("flag", () => {
  test("ends the game when the side to move runs out of time", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"], 0);
    expect(flag(afterE4, 179_999).end).toBeUndefined();
    expect(flag(afterE4, 180_000).end).toEqual({ reason: "timeout", winner: "white" });
  });
});

describe("takebacks", () => {
  test("take back the player's move and Stone's reply on the player's turn", () => {
    const game = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5", "Nf3", "Nc6"]);
    expect(takebackPlies(game, lineOf(game))).toBe(2);
    expect(sans(takeBack(game, 0))).toEqual(["e4", "e5"]);
  });

  test("take back only the player's move while Stone is thinking", () => {
    const game = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5", "Nf3"]);
    expect(sans(takeBack(game, 0))).toEqual(["e4", "e5"]);
  });

  test("keep the taken-back moves in the tree as a variation once another move is played", () => {
    const game = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5", "Nf3", "Nc6"]);
    const replayed = alternate(takeBack(game, 0), ["Bc4"]);
    expect(sans(replayed)).toEqual(["e4", "e5", "Bc4"]);
    expect(replayed.tree.children[0]?.children[0]?.children.map((node) => node.san)).toEqual(["Bc4", "Nf3"]);
  });

  test("forget Stone's score, which belonged to a position no longer on the board", () => {
    const game = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5"]);
    expect(takeBack(game, 0).stoneScore).toBeUndefined();
  });

  test("are not offered before the player has moved", () => {
    const stoneFirst = alternate(newGame(stoneWhite, Chess.default(), 0), ["e4"]);
    expect(takebackPlies(stoneFirst, lineOf(stoneFirst))).toBe(0);
    expect(takeBack(stoneFirst, 0)).toBe(stoneFirst);
  });

  test("are not offered after the game has ended", () => {
    const over = resign(newGame(stoneBlack, Chess.default(), 0), 0);
    expect(takebackPlies(over, lineOf(over))).toBe(0);
  });
});

describe("resign", () => {
  test("gives the game to Stone", () => {
    expect(resign(newGame(stoneBlack, Chess.default(), 0), 0).end).toEqual({ reason: "resignation", winner: "black" });
  });
});

describe("draw offers", () => {
  test("are accepted when Stone's own score is -0.3 or worse", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"]);
    const stoneWorse = playStoneMove(afterE4, move(afterE4, "f6"), { kind: "cp", cp: 45 }, 0);
    expect(offerDraw(stoneWorse, 0).end).toEqual({ reason: "agreement", winner: undefined });
  });

  test("are declined otherwise, and can be made again only after another move", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"]);
    const level = playStoneMove(afterE4, move(afterE4, "e5"), { kind: "cp", cp: -10 }, 0);
    const declined = offerDraw(level, 0);
    expect(declined.end).toBeUndefined();
    expect(canOfferDraw(level, lineOf(level))).toBe(true);
    expect(canOfferDraw(declined, lineOf(declined))).toBe(false);
    const later = alternate(declined, ["Nf3", "Nc6"]);
    expect(canOfferDraw(later, lineOf(later))).toBe(true);
  });

  test("cannot be made while Stone is thinking", () => {
    const thinking = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"]);
    expect(canOfferDraw(thinking, lineOf(thinking))).toBe(false);
  });
});

describe("set-up positions", () => {
  test("play from the FEN given, with Stone to move when it is Stone's colour", () => {
    const start = Chess.fromSetup(parseFen("4k3/8/8/8/8/8/4P3/4K3 b - - 0 40").unwrap()).unwrap();
    const game = newGame(stoneBlack, start, 0);
    expect(startFen(game)).toBe("4k3/8/8/8/8/8/4P3/4K3 b - - 0 40");
    expect(isStoneTurn(game, lineOf(game))).toBe(true);
  });
});
