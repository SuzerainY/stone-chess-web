import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal, type NormalMove } from "chessops/types";
import { describe, expect, test } from "vitest";

import { nodesAlong } from "@/game/tree";

import {
  answerDrawOffer,
  canOfferDraw,
  clockReading,
  flag,
  isPlayerTurn,
  isStoneTurn,
  lineOf,
  newGame,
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
const moveTwenty = Chess.fromSetup(parseFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 20").unwrap()).unwrap();
const rookEnding = Chess.fromSetup(parseFen("4r1k1/5pp1/7p/8/8/7P/5PP1/R5K1 w - - 0 40").unwrap()).unwrap();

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
      ? playStoneMove(current, played, now)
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
  test("record each move in SAN", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"]);
    const game = playStoneMove(afterE4, move(afterE4, "c5"), 1_000);
    expect(sans(game)).toEqual(["e4", "c5"]);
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
    const afterNf3 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5", "Nf3"], 0);
    const late = playStoneMove(afterNf3, move(afterNf3, "Nc6"), 180_000);
    expect(late.end).toEqual({ reason: "timeout", winner: "white" });
    expect(sans(late)).toEqual(["e4", "e5", "Nf3"]);
  });

  test("cost nothing on each side's first move, however long it takes", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"], 50_000);
    const afterE5 = playStoneMove(afterE4, move(afterE4, "e5"), 500_000);
    expect(afterE5.end).toBeUndefined();
    expect(afterE5.clock?.remaining).toEqual({ white: 180_000, black: 180_000 });
    expect(afterE5.clock?.running).toBe("white");
  });
});

describe("flag", () => {
  test("ends the game when the side to move runs out of time", () => {
    const afterNf3 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5", "Nf3"], 0);
    expect(flag(afterNf3, 179_999).end).toBeUndefined();
    expect(flag(afterNf3, 180_000).end).toEqual({ reason: "timeout", winner: "white" });
  });

  test("never flags a side before both have made their first move", () => {
    const afterE4 = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4"], 0);
    expect(flag(afterE4, 10_000_000).end).toBeUndefined();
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
  test("are accepted from move 20 when Stone's own score of the offered position is -0.3 or worse", () => {
    const offered = alternate(newGame(stoneBlack, moveTwenty, 0), ["e4", "f6"]);
    const answered = answerDrawOffer(offered, { kind: "cp", cp: 45 }, clockReading(offered, 0), 0);
    expect(answered.end).toEqual({ reason: "agreement", winner: undefined });
  });

  test("are accepted before move 20, with most pieces on, only when Stone is being mated", () => {
    const offered = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "f6"]);
    const losing = answerDrawOffer(offered, { kind: "cp", cp: 250 }, clockReading(offered, 0), 0);
    expect(losing.end).toBeUndefined();
    const mated = answerDrawOffer(offered, { kind: "mate", moves: 2 }, clockReading(offered, 0), 0);
    expect(mated.end).toEqual({ reason: "agreement", winner: undefined });
  });

  test("are declined otherwise, and can be made again only after another move", () => {
    const level = alternate(newGame(stoneBlack, Chess.default(), 0), ["e4", "e5"]);
    const declined = answerDrawOffer(level, { kind: "cp", cp: 10 }, clockReading(level, 0), 0);
    expect(declined.end).toBeUndefined();
    expect(canOfferDraw(level, lineOf(level))).toBe(true);
    expect(canOfferDraw(declined, lineOf(declined))).toBe(false);
    const later = alternate(declined, ["Nf3", "Nc6"]);
    expect(canOfferDraw(later, lineOf(later))).toBe(true);
  });

  test("in a level ending, are accepted at +0.2 or less while the player's clock shows half of Stone's", () => {
    const started = alternate(newGame(stoneBlack, rookEnding, 0), ["Kh2", "Kh7"]);
    const halfGoneMs = 90_000;
    const atHalf = answerDrawOffer(started, { kind: "cp", cp: 0 }, clockReading(started, halfGoneMs), halfGoneMs);
    expect(atHalf.end).toEqual({ reason: "agreement", winner: undefined });
    const underHalf = answerDrawOffer(started, { kind: "cp", cp: 0 }, clockReading(started, halfGoneMs + 1), 0);
    expect(underHalf.end).toBeUndefined();
  });

  test("read each side's remaining time at the moment of the offer, and no clock when Unlimited", () => {
    const started = alternate(newGame(stoneBlack, rookEnding, 0), ["Kh2", "Kh7"]);
    expect(clockReading(started, 90_000)).toEqual({ white: 90_000, black: 180_000 });
    expect(clockReading(newGame(stoneWhite, rookEnding, 0), 90_000)).toBeUndefined();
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
