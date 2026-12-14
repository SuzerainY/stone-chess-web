import { describe, expect, test } from "vitest";

import { lichessContent } from "@/content/lichess";
import type { GameHead } from "@/lichess/game";
import type { Position } from "@/lichess/position";
import type { FinishedGame, LiveGame } from "@/lichess/shown-game";

import {
  boardLabel,
  endAnnouncement,
  formatClock,
  gameResult,
  metaLine,
  moveLine,
  playedLine,
  playingAnnouncement,
  resultLine,
  visualRating,
} from "./live-text";

const copy = lichessContent.live;

const head: GameHead = {
  id: "M2DMbQxu",
  createdAt: 1796707601644,
  speed: "rapid",
  rated: true,
  botColor: "black",
  players: {
    white: { id: "opponentbot", name: "OpponentBot", title: "BOT", rating: 2105, provisional: false },
    black: { id: "stonechessgo", name: "StoneChessGo", title: "BOT", rating: 2373, provisional: true },
  },
};

const position: Position = {
  fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
  turn: "white",
  ply: 4,
  lastMove: { from: "b8", to: "c6", promotion: undefined },
  clocks: { white: 252, black: 7 },
};

const game: LiveGame = { head, timeControl: "10+5", position, opening: undefined };
const finished: FinishedGame = { ...game, status: "resign", winner: "black" };

describe("formatClock", () => {
  test.each([
    [252, "4:12"],
    [7, "0:07"],
    [600, "10:00"],
    [0, "0:00"],
  ])("shows %i seconds as %s", (seconds, shown) => {
    expect(formatClock(seconds)).toBe(shown);
  });
});

describe("visual text", () => {
  test("gives the speed with its time control, then whether the game is rated", () => {
    expect(metaLine(game, copy)).toBe("Rapid 10+5 · Rated");
  });

  test("leaves out a time control Lichess did not give", () => {
    expect(metaLine({ ...game, timeControl: undefined, head: { ...head, rated: false } }, copy)).toBe("Rapid · Casual");
  });

  test("marks a provisional rating with a question mark, visually only", () => {
    expect(visualRating(head.players.black)).toBe("2373?");
    expect(visualRating(head.players.white)).toBe("2105");
  });

  test.each([
    [0, "white", "Starting position · 3 half-moves behind live"],
    [1, "black", "Move 1 · Black to move · 3 half-moves behind live"],
    [2, "white", "Move 2 · White to move · 3 half-moves behind live"],
    [3, "black", "Move 2 · Black to move · 3 half-moves behind live"],
  ] as const)("numbers the move of a live position at ply %i", (ply, turn, line) => {
    expect(moveLine({ ...position, ply, turn }, false, copy)).toBe(line);
  });

  test("says nothing of the delay for a live game without clocks, which Lichess does not delay", () => {
    expect(moveLine({ ...position, ply: 2, turn: "white", clocks: undefined }, false, copy)).toBe("Move 2 · White to move");
  });

  test.each([
    [81, "Final position after move 41"],
    [82, "Final position after move 41"],
    [156, "Final position after move 78"],
    [0, "Starting position"],
  ])("names the last move played in a finished game of %i plies", (ply, line) => {
    expect(moveLine({ ...position, ply }, true, copy)).toBe(line);
  });

  test("dates a game in UTC, the same on the server and in any browser", () => {
    expect(playedLine(Date.UTC(2026, 11, 12, 23, 59), copy)).toBe("Played 12 December 2026");
    expect(playedLine(1797226745895, copy)).toBe("Played 14 December 2026");
  });

  test("puts the score before the result sentence", () => {
    expect(resultLine(gameResult(finished, copy))).toBe("0–1 · StoneChessGo won by resignation");
  });

  test("shows the sentence alone when the result has no score", () => {
    const unknown: FinishedGame = { ...finished, status: "unknownFinish", winner: undefined };
    expect(resultLine(gameResult(unknown, copy))).toBe("Game over");
  });
});

describe("boardLabel", () => {
  test("describes a live game in Murphy's words", () => {
    expect(boardLabel(game, false, copy)).toBe(
      "Live game, delayed by 3 half-moves. StoneChessGo, Black, provisional rating, against BOT OpponentBot, rated 2105. Last move b8 to c6. White to move. Clocks: StoneChessGo 0:07, OpponentBot 4:12.",
    );
  });

  test("says Starting position before any move", () => {
    const start = { ...game, position: { ...position, lastMove: undefined } };
    expect(boardLabel(start, false, copy)).toContain(" Starting position. White to move.");
  });

  test("names the piece a pawn promotes to", () => {
    const promoted: LiveGame = { ...game, position: { ...position, lastMove: { from: "e7", to: "e8", promotion: "knight" } } };
    expect(boardLabel(promoted, false, copy)).toContain(" Last move e7 to e8, promotes to knight.");
  });

  test("drops the clocks and the delay for a game without clocks", () => {
    const unclocked = { ...game, position: { ...position, clocks: undefined } };
    expect(boardLabel(unclocked, false, copy)).toBe(
      "Live game. StoneChessGo, Black, provisional rating, against BOT OpponentBot, rated 2105. Last move b8 to c6. White to move.",
    );
  });

  test("describes a finished game without the side to move", () => {
    expect(boardLabel(finished, true, copy)).toBe(
      "Finished game. StoneChessGo, Black, provisional rating, against BOT OpponentBot, rated 2105. Last move b8 to c6. Clocks: StoneChessGo 0:07, OpponentBot 4:12.",
    );
  });
});

describe("announcements", () => {
  test("announces the game being played, for a visitor who may join mid-game", () => {
    expect(playingAnnouncement(game, copy)).toBe(
      "StoneChessGo is playing a rated rapid game, 10+5, as Black against BOT OpponentBot.",
    );
  });

  test("announces a casual game without a time control", () => {
    const casual = { ...game, timeControl: undefined, head: { ...head, rated: false, speed: "correspondence" as const } };
    expect(playingAnnouncement(casual, copy)).toBe(
      "StoneChessGo is playing a casual correspondence game, as Black against BOT OpponentBot.",
    );
  });

  test("announces the end of a game without the score", () => {
    expect(endAnnouncement(finished, copy)).toBe("Game over: StoneChessGo won by resignation.");
  });

  test("announces Game over once when that is the whole result", () => {
    const unknown: FinishedGame = { ...finished, status: "unknownFinish", winner: undefined };
    expect(endAnnouncement(unknown, copy)).toBe("Game over.");
  });
});
