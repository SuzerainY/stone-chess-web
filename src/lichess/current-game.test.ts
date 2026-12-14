import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { decodeCurrentGame, statusOfCurrentGame } from "./current-game";

const botId = "stonechessgo";

const recordedJson = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./testdata/${name}`, import.meta.url), "utf8"));
const recorded = recordedJson("current-game-finished.json");

function game(fields: Record<string, unknown>): Record<string, unknown> {
  return {
    id: "yA3zzrSC",
    rated: true,
    variant: "standard",
    speed: "blitz",
    createdAt: 1797226745895,
    status: "started",
    players: {
      white: { user: { name: "StoneChessGo", title: "BOT", id: "stonechessgo" }, rating: 2373, provisional: true },
      black: { user: { name: "OpponentBot", title: "BOT", id: "opponentbot" }, rating: 2855 },
    },
    clock: { initial: 300, increment: 3, totalTime: 420 },
    ...fields,
  };
}

const finished = (fields: Record<string, unknown>) =>
  game({
    status: "resign",
    winner: "white",
    moves: "e4 e5 Nf3",
    lastFen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 1",
    lastMove: "g1f3",
    clocks: [30003, 30003, 29811],
    ...fields,
  });

describe("decodeCurrentGame on a game in progress", () => {
  test("reads a recorded game in progress as playing, with the opening Lichess has identified", () => {
    expect(decodeCurrentGame(recordedJson("current-game-ongoing.json"), botId)).toEqual({
      kind: "ongoing",
      status: { kind: "playing", gameId: "uFAHtirJ", timeControl: "3+2", standard: true },
      opening: { name: "Zukertort Opening: Quiet System", ply: 3 },
    });
  });

  test("reads the game as playing, with its time control in minutes", () => {
    expect(decodeCurrentGame(game({}), botId)).toEqual({
      kind: "ongoing",
      status: { kind: "playing", gameId: "yA3zzrSC", timeControl: "5+3", standard: true },
      opening: undefined,
    });
  });

  test("keeps the opening Lichess has identified so far", () => {
    const opening = { eco: "C00", name: "French Defense", ply: 2 };
    expect(decodeCurrentGame(game({ opening }), botId)).toMatchObject({
      kind: "ongoing",
      opening: { name: "French Defense", ply: 2 },
    });
  });

  test("reads a game created but not yet started as in progress", () => {
    expect(decodeCurrentGame(game({ status: "created" }), botId)).toMatchObject({
      kind: "ongoing",
      status: { gameId: "yA3zzrSC" },
    });
  });

  test.each([
    [15, "¼+0"],
    [30, "½+0"],
    [45, "¾+0"],
    [90, "1.5+0"],
  ])("writes a %i s clock as Lichess does", (initial, timeControl) => {
    expect(decodeCurrentGame(game({ clock: { initial, increment: 0 } }), botId)).toMatchObject({
      status: { timeControl },
    });
  });

  test("leaves the time control out of a game without a clock", () => {
    expect(decodeCurrentGame(game({ clock: undefined }), botId)).toMatchObject({ status: { timeControl: undefined } });
  });

  test("marks a game in another variant as not standard", () => {
    expect(decodeCurrentGame(game({ variant: "chess960" }), botId)).toMatchObject({ status: { standard: false } });
  });
});

describe("decodeCurrentGame on a finished game", () => {
  test("reads a recorded last game with its final position, clocks, opening and result", () => {
    expect(decodeCurrentGame(recorded, botId)).toEqual({
      kind: "finished",
      game: {
        head: {
          id: "EHE63YnZ",
          createdAt: 1797226745895,
          speed: "blitz",
          rated: true,
          botColor: "white",
          players: {
            white: { id: "stonechessgo", name: "StoneChessGo", title: "BOT", rating: 1887, provisional: false },
            black: { id: "opponentbot", name: "OpponentBot", title: "BOT", rating: 2034, provisional: false },
          },
        },
        timeControl: "3+2",
        position: {
          fen: "8/8/2q5/2q5/p2K4/1r3k2/8/8 w - - 2 79",
          turn: "white",
          ply: 156,
          lastMove: { from: "h5", to: "c5", promotion: undefined },
          clocks: { white: 27.31, black: 21.86 },
        },
        opening: { name: "French Defense: Knight Variation", ply: 3 },
        status: "mate",
        winner: "black",
      },
    });
  });

  test("counts the moves for the ply, because Lichess's last FEN always says move 1", () => {
    expect(decodeCurrentGame(finished({}), botId)).toMatchObject({
      game: { position: { ply: 3, turn: "black", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2" } },
    });
  });

  test("gives a side that has not moved its starting time", () => {
    const oneMove = finished({
      moves: "e4",
      lastFen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      lastMove: "e2e4",
      clocks: [30003],
    });
    expect(decodeCurrentGame(oneMove, botId)).toMatchObject({
      game: { position: { ply: 1, clocks: { white: 300.03, black: 300 } } },
    });
  });

  test("leaves the clocks out of a game without a clock", () => {
    expect(decodeCurrentGame(finished({ clock: undefined, clocks: undefined }), botId)).toMatchObject({
      game: { timeControl: undefined, position: { clocks: undefined } },
    });
  });

  test("reads a draw as having no winner", () => {
    expect(decodeCurrentGame(finished({ status: "stalemate", winner: undefined }), botId)).toMatchObject({
      game: { status: "stalemate", winner: undefined },
    });
  });

  test.each([
    ["aborted", finished({ status: "aborted", winner: undefined })],
    ["never started", finished({ status: "noStart", winner: undefined })],
    ["in another variant", finished({ variant: "chess960" })],
    ["without its final position", finished({ lastFen: undefined })],
    ["without its moves", finished({ moves: undefined })],
    ["without the bot", finished({ players: { white: { user: { name: "A", id: "a" } }, black: { user: { name: "B", id: "b" } } } })],
  ])("skips a last game that is %s", (_, json) => {
    expect(decodeCurrentGame(json, botId)).toEqual({ kind: "skipped" });
  });

  test.each([
    ["a game id that is not a Lichess game id", game({ id: "../x" })],
    ["a game with no status", game({ status: undefined })],
    ["an error object", { error: "Not found" }],
    ["a list", [game({})]],
  ])("rejects %s", (_, json) => {
    expect(decodeCurrentGame(json, botId)).toBeUndefined();
  });
});

describe("statusOfCurrentGame", () => {
  test("reads the bot as playing a game in progress", () => {
    const current = decodeCurrentGame(game({}), botId);
    expect(current && statusOfCurrentGame(current)).toMatchObject({ kind: "playing", gameId: "yA3zzrSC" });
  });

  test.each(["mate", "resign", "outoftime", "aborted", "draw"])(
    "reads the bot as online when its last game ended by %s",
    (status) => {
      const current = decodeCurrentGame(finished({ status }), botId);
      expect(current && statusOfCurrentGame(current)).toEqual({ kind: "online" });
    },
  );
});
