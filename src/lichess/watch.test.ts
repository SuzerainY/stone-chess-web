import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { decodeCurrentGame, type CurrentGame } from "./current-game";
import type { GameEnd, GameHead } from "./game";
import type { Position } from "./position";
import type { FinishedGame } from "./shown-game";
import type { BotStatus } from "./status";
import {
  cardView,
  firstShownPly,
  reduceWatch,
  shownGame,
  wantsCurrentGame,
  watchStateFrom,
  type WatchEvent,
  type WatchState,
} from "./watch";

const botId = "stonechessgo";
const gameId = "M2DMbQxu";
const otherGameId = "OX0b37XU";

const head: GameHead = {
  id: gameId,
  createdAt: 1796707601644,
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

const french = { name: "French Defense", ply: 2 };

const earlierGame: FinishedGame = {
  head: { ...head, id: otherGameId },
  timeControl: "3+2",
  position: position(40),
  opening: undefined,
  status: "resign",
  winner: "white",
};

const playing = (id: string, standard = true): BotStatus => ({ kind: "playing", gameId: id, timeControl: "10+5", standard });
const status = (value: BotStatus): WatchEvent => ({ type: "status", status: value });
const current = (game: CurrentGame): WatchEvent => ({ type: "currentGame", game });
const ongoing = (id: string, opening = french): WatchEvent =>
  current({ kind: "ongoing", status: { kind: "playing", gameId: id, timeControl: "10+5", standard: true }, opening });
const headLine: WatchEvent = { type: "line", line: { kind: "head", head } };
const positionLine = (ply: number): WatchEvent => ({ type: "line", line: { kind: "position", position: position(ply) } });
const endLine = (end: GameEnd): WatchEvent => ({ type: "line", line: { kind: "end", end } });

const empty = watchStateFrom(undefined);

function run(events: readonly WatchEvent[], from: WatchState = empty): WatchState {
  return events.reduce(reduceWatch, from);
}

const live = run([status(playing(gameId)), headLine, positionLine(10)]);
const over = run([endLine({ id: gameId, status: "mate", winner: "black" })], live);

describe("reduceWatch", () => {
  test("starts with no presence, an idle board and the server's last game", () => {
    expect(watchStateFrom(earlierGame)).toEqual({
      presence: undefined,
      board: { kind: "idle" },
      lastGame: earlierGame,
      finishedGameId: undefined,
    });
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
      opening: undefined,
    });
  });

  test("only links to a game in another variant", () => {
    expect(run([status(playing(gameId, false))]).board).toEqual({ kind: "elsewhere", gameId });
  });

  test("goes live at the first position after the head", () => {
    expect(live.board).toEqual({
      kind: "live",
      game: { head, timeControl: "10+5", position: position(10), opening: undefined },
    });
  });

  test("carries the opening found before the stream into the live game", () => {
    const state = run([status(playing(gameId)), ongoing(gameId), headLine, positionLine(10)]);
    expect(state.board).toMatchObject({ kind: "live", game: { opening: french } });
  });

  test("updates the opening of the live game", () => {
    expect(run([ongoing(gameId)], live).board).toMatchObject({ kind: "live", game: { opening: french } });
  });

  test("ignores the opening of another game", () => {
    expect(run([ongoing(otherGameId)], live).board).toEqual(live.board);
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

  test("makes the finished game the last game, with the end record's status and winner", () => {
    expect(over.board).toEqual({ kind: "idle" });
    expect(over.lastGame).toEqual({
      head,
      timeControl: "10+5",
      position: position(10),
      opening: undefined,
      status: "mate",
      winner: "black",
    });
  });

  test("reads the bot as online, not playing, as soon as its game ends", () => {
    expect(over.presence).toBe("online");
  });

  test("keeps an offline reading when a game ends", () => {
    const offlineLive = run([status({ kind: "offline" })], live);
    const ended = run([endLine({ id: gameId, status: "mate", winner: "black" })], { ...offlineLive, board: live.board });
    expect(ended.presence).toBe("offline");
  });

  test("reads the bot as online while Lichess still reports the finished game as being played", () => {
    expect(run([status(playing(gameId))], over).presence).toBe("online");
  });

  test("reads the bot as playing when the poll finds a new game after a finished one", () => {
    expect(run([status(playing(otherGameId))], over).presence).toBe("playing");
  });

  test.each(["aborted", "noStart"] as const)("keeps the previous last game when the game ends as %s", (ended) => {
    const from = run([status(playing(gameId)), headLine, positionLine(10)], watchStateFrom(earlierGame));
    const state = run([endLine({ id: gameId, status: ended, winner: undefined })], from);
    expect(state).toMatchObject({ board: { kind: "idle" }, lastGame: earlierGame });
  });

  test("ignores an end record for another game", () => {
    expect(run([endLine({ id: otherGameId, status: "mate", winner: "white" })], live)).toEqual(live);
  });

  test("keeps the last game when the poll says the bot is online or offline", () => {
    expect(run([status({ kind: "online" })], over).lastGame).toEqual(over.lastGame);
    expect(run([status({ kind: "offline" })], over).lastGame).toEqual(over.lastGame);
  });

  test("does not reopen a finished game the poll still reports", () => {
    expect(run([status(playing(gameId))], over).board).toEqual({ kind: "idle" });
  });

  test("does not reopen an aborted game the poll still reports", () => {
    const aborted = run([endLine({ id: gameId, status: "aborted", winner: undefined }), status(playing(gameId))], live);
    expect(aborted.board).toEqual({ kind: "idle" });
  });

  test("connects to a new game after a finished one", () => {
    expect(run([status(playing(otherGameId))], over).board).toMatchObject({ kind: "connecting", gameId: otherGameId });
  });

  test("replaces the last game with the one Lichess exports", () => {
    const state = run([current({ kind: "finished", game: earlierGame })], over);
    expect(state.lastGame).toEqual(earlierGame);
  });

  test("keeps the last game when Lichess's current game is skipped", () => {
    expect(run([current({ kind: "skipped" })], over)).toEqual(over);
  });

  test("goes idle when the game being streamed no longer exists", () => {
    expect(run([{ type: "streamGone" }], live).board).toEqual({ kind: "idle" });
  });

  test("goes idle when a poll after a hidden tab finds the game over", () => {
    expect(run([status({ kind: "online" })], live).board).toEqual({ kind: "idle" });
  });

  test("ignores stream lines while idle", () => {
    expect(run([headLine, positionLine(3)])).toEqual(empty);
  });
});

describe("shownGame", () => {
  test("shows the live game once its board shows a move", () => {
    expect(shownGame(live)).toEqual({ kind: "live", game: live.board.kind === "live" ? live.board.game : undefined });
  });

  test("shows the last game while connecting to a new one or playing a variant", () => {
    const from = watchStateFrom(earlierGame);
    expect(shownGame(run([status(playing(gameId))], from))).toEqual({ kind: "last", game: earlierGame });
    expect(shownGame(run([status(playing(gameId, false))], from))).toEqual({ kind: "last", game: earlierGame });
  });

  test("shows nothing when there is no last game", () => {
    expect(shownGame(empty)).toEqual({ kind: "none" });
  });
});

describe("wantsCurrentGame", () => {
  test("checks the last game once a visit while the bot is not playing", () => {
    expect(wantsCurrentGame(empty, { kind: "online" }, false)).toBe(true);
    expect(wantsCurrentGame(empty, { kind: "offline" }, false)).toBe(true);
    expect(wantsCurrentGame(empty, { kind: "online" }, true)).toBe(false);
  });

  test("looks up the opening of a new standard game before streaming it", () => {
    expect(wantsCurrentGame(empty, playing(gameId), true)).toBe(true);
  });

  test("does not look up a game it is already watching, a finished one or a variant", () => {
    expect(wantsCurrentGame(live, playing(gameId), false)).toBe(false);
    expect(wantsCurrentGame(over, playing(gameId), false)).toBe(false);
    expect(wantsCurrentGame(empty, playing(gameId, false), false)).toBe(false);
  });
});

describe("cardView", () => {
  const before = watchStateFrom(earlierGame);
  const connecting = run([status(playing(gameId))], before);
  const atStart = run([headLine, positionLine(0)], connecting);
  const firstMove = run([positionLine(firstShownPly)], atStart);
  const lastShown = { kind: "last", game: earlierGame };

  test("shows the last game while the live board is still at the starting position", () => {
    expect(cardView(connecting).shown).toEqual(lastShown);
    expect(cardView(atStart).shown).toEqual(lastShown);
  });

  test("shows the live game once the board shows its first move", () => {
    expect(cardView(firstMove).shown).toMatchObject({ kind: "live", game: { position: position(firstShownPly) } });
  });

  test("reads the bot as online while its new game has no move to show", () => {
    expect(cardView(connecting).presence).toBe("online");
    expect(cardView(atStart).presence).toBe("online");
  });

  test("reads the bot as playing once the board shows the first move", () => {
    expect(cardView(firstMove).presence).toBe("playing");
  });

  test("reads the bot as playing a game in another variant, and links only to it", () => {
    expect(cardView(run([status(playing(gameId, false))], before))).toEqual({
      presence: "playing",
      shown: lastShown,
      elsewhereGameId: gameId,
    });
  });

  test("never links to a standard game that has no move to show", () => {
    expect(cardView(connecting).elsewhereGameId).toBeUndefined();
    expect(cardView(atStart).elsewhereGameId).toBeUndefined();
  });

  test("shows a game joined mid-way as live at once", () => {
    expect(cardView(live)).toMatchObject({ presence: "playing", shown: { kind: "live" } });
  });

  test("keeps the held result while a new game waits for its first move", () => {
    expect(cardView(run([status(playing(otherGameId))], over))).toEqual({
      presence: "online",
      shown: { kind: "last", game: over.lastGame },
      elsewhereGameId: undefined,
    });
  });

  test("shows a game that ends inside the delay as the last game, never as live", () => {
    const ended = run([endLine({ id: gameId, status: "resign", winner: "white" })], atStart);
    expect(cardView(ended)).toMatchObject({
      presence: "online",
      shown: { kind: "last", game: { head: { id: gameId }, status: "resign", winner: "white" } },
    });
  });

  test.each(["aborted", "noStart"] as const)(
    "keeps the last game and online presence when a game ends as %s before its first move",
    (ended) => {
      const state = run([endLine({ id: gameId, status: ended, winner: undefined })], atStart);
      expect(cardView(state)).toEqual({ presence: "online", shown: lastShown, elsewhereGameId: undefined });
    },
  );

  test("never shows an aborted game as the last game", () => {
    const recorded = JSON.parse(
      readFileSync(new URL("./testdata/current-game-finished.json", import.meta.url), "utf8"),
    ) as Record<string, unknown>;
    const exported = (fields: Record<string, unknown>): readonly WatchEvent[] => {
      const game = decodeCurrentGame({ ...recorded, ...fields }, botId);
      return game === undefined ? [] : [current(game)];
    };
    const aborted = run([endLine({ id: gameId, status: "aborted", winner: undefined })], atStart);
    expect(cardView(run(exported({ status: "aborted", winner: undefined }), aborted)).shown).toEqual(lastShown);
    expect(cardView(run(exported({}), aborted)).shown).toMatchObject({ kind: "last", game: { status: "mate" } });
  });

  test.each(["online", "offline"] as const)("keeps an %s reading unchanged", (kind) => {
    expect(cardView(run([status({ kind })], before)).presence).toBe(kind);
  });

  test("has no presence before the first poll", () => {
    expect(cardView(before).presence).toBeUndefined();
  });
});
