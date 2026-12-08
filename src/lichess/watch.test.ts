import { describe, expect, test } from "vitest";

import type { GameEnd, GameHead } from "./game";
import type { Position } from "./position";
import type { BotStatus } from "./status";
import { initialWatchState, reduceWatch, type WatchEvent, type WatchState } from "./watch";

const gameId = "M2DMbQxu";
const otherGameId = "OX0b37XU";

const head: GameHead = {
  id: gameId,
  speed: "rapid",
  rated: true,
  botColor: "black",
  players: {
    white: { id: "opponentbot", name: "OpponentBot", title: "BOT", rating: 2000, provisional: false },
    black: { id: "stonechessgo", name: "StoneChessGo", title: "BOT", rating: 2373, provisional: true },
  },
};

function position(ply: number): Position {
  return { fen: `8/8/8/8/8/8/8/k6K w - - 0 ${ply}`, turn: "white", ply, lastMove: undefined, clocks: undefined };
}

const playing = (id: string, standard = true): BotStatus => ({ kind: "playing", gameId: id, timeControl: "10+5", standard });
const status = (value: BotStatus): WatchEvent => ({ type: "status", status: value });
const headLine: WatchEvent = { type: "line", line: { kind: "head", head } };
const positionLine = (ply: number): WatchEvent => ({ type: "line", line: { kind: "position", position: position(ply) } });
const endLine = (end: GameEnd): WatchEvent => ({ type: "line", line: { kind: "end", end } });

function run(events: readonly WatchEvent[], from: WatchState = initialWatchState): WatchState {
  return events.reduce(reduceWatch, from);
}

const live = run([status(playing(gameId)), headLine, positionLine(10)]);
const over = run([endLine({ id: gameId, status: "mate", winner: "black" })], live);

describe("reduceWatch", () => {
  test("starts with no presence and an idle board", () => {
    expect(initialWatchState).toEqual({ presence: undefined, board: { kind: "idle" }, finishedGameId: undefined });
  });

  test("takes the presence from the status poll", () => {
    expect(run([status({ kind: "online" })]).presence).toBe("online");
    expect(run([status({ kind: "offline" })]).presence).toBe("offline");
  });

  test("connects to a standard game the poll finds, keeping its time control", () => {
    expect(run([status(playing(gameId))]).board).toEqual({
      kind: "connecting",
      gameId,
      timeControl: "10+5",
      head: undefined,
    });
  });

  test("only links to a game in another variant", () => {
    expect(run([status(playing(gameId, false))]).board).toEqual({ kind: "elsewhere", gameId });
  });

  test("goes live at the first position after the head", () => {
    expect(live.board).toEqual({ kind: "live", game: { head, timeControl: "10+5", position: position(10) } });
  });

  test("ignores a position that arrives before the head", () => {
    expect(run([status(playing(gameId)), positionLine(10)]).board.kind).toBe("connecting");
  });

  test("ignores a head for another game", () => {
    const state = run([status(playing(otherGameId)), headLine]);
    expect(state.board).toMatchObject({ kind: "connecting", head: undefined });
  });

  test("moves to each later position", () => {
    expect(run([positionLine(11)], live).board).toMatchObject({ game: { position: { ply: 11 } } });
  });

  test("never moves back when a reconnected stream replays earlier positions", () => {
    expect(run([headLine, positionLine(0), positionLine(4)], live).board).toEqual(live.board);
  });

  test("stays on its game while the poll reports the same game", () => {
    expect(run([status(playing(gameId))], live).board).toEqual(live.board);
  });

  test("freezes the final position with the end record's status and winner", () => {
    expect(over.board).toEqual({
      kind: "over",
      game: { head, timeControl: "10+5", position: position(10), status: "mate", winner: "black" },
    });
  });

  test.each(["aborted", "noStart"] as const)("goes idle, with no result, when the game ends as %s", (ended) => {
    expect(run([endLine({ id: gameId, status: ended, winner: "white" })], live).board).toEqual({ kind: "idle" });
  });

  test("ignores an end record for another game", () => {
    expect(run([endLine({ id: otherGameId, status: "mate", winner: "white" })], live).board).toEqual(live.board);
  });

  test("keeps the result when the poll says the bot is online or offline", () => {
    expect(run([status({ kind: "online" })], over).board).toEqual(over.board);
    expect(run([status({ kind: "offline" })], over).board).toEqual(over.board);
  });

  test("keeps the result while the poll still reports the finished game", () => {
    expect(run([status(playing(gameId))], over).board).toEqual(over.board);
  });

  test("ends the hold at once when the poll finds a new game", () => {
    expect(run([status(playing(otherGameId))], over).board).toMatchObject({ kind: "connecting", gameId: otherGameId });
  });

  test("does not reopen a finished game the poll still reports after the hold", () => {
    expect(run([{ type: "holdExpired" }, status(playing(gameId))], over).board).toEqual({ kind: "idle" });
  });

  test("does not reopen an aborted game the poll still reports", () => {
    const aborted = run([endLine({ id: gameId, status: "aborted", winner: undefined }), status(playing(gameId))], live);
    expect(aborted.board).toEqual({ kind: "idle" });
  });

  test("goes idle when the hold expires", () => {
    expect(run([{ type: "holdExpired" }], over).board).toEqual({ kind: "idle" });
  });

  test("goes idle when the game being streamed no longer exists", () => {
    expect(run([{ type: "streamGone" }], live).board).toEqual({ kind: "idle" });
  });

  test("goes idle when a poll after a hidden tab finds the game over", () => {
    expect(run([status({ kind: "online" })], live).board).toEqual({ kind: "idle" });
  });

  test("ignores stream lines while idle", () => {
    expect(run([headLine, positionLine(3)]).board).toEqual({ kind: "idle" });
  });
});
