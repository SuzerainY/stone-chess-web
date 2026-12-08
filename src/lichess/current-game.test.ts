import { describe, expect, test } from "vitest";

import { decodeCurrentGame } from "./current-game";

function game(fields: Record<string, unknown>): Record<string, unknown> {
  return {
    id: "yA3zzrSC",
    rated: true,
    variant: "standard",
    speed: "blitz",
    status: "started",
    players: {
      white: { user: { name: "StoneChessGo", title: "BOT", id: "stonechessgo" }, rating: 2373, provisional: true },
      black: { user: { name: "OpponentBot", title: "BOT", id: "opponentbot" }, rating: 2855 },
    },
    clock: { initial: 300, increment: 3, totalTime: 420 },
    ...fields,
  };
}

describe("decodeCurrentGame", () => {
  test("reads a game in progress, with its time control in minutes", () => {
    expect(decodeCurrentGame(game({}))).toEqual({
      kind: "playing",
      gameId: "yA3zzrSC",
      timeControl: "5+3",
      standard: true,
    });
  });

  test("reads a game created but not yet started as in progress", () => {
    expect(decodeCurrentGame(game({ status: "created" }))).toMatchObject({ kind: "playing", gameId: "yA3zzrSC" });
  });

  test.each([
    [15, "¼+0"],
    [30, "½+0"],
    [45, "¾+0"],
    [90, "1.5+0"],
  ])("writes a %i s clock as Lichess does", (initial, timeControl) => {
    expect(decodeCurrentGame(game({ clock: { initial, increment: 0 } }))).toMatchObject({ timeControl });
  });

  test("leaves the time control out of a game without a clock", () => {
    expect(decodeCurrentGame(game({ clock: undefined }))).toMatchObject({ kind: "playing", timeControl: undefined });
  });

  test("marks a game in another variant as not standard", () => {
    expect(decodeCurrentGame(game({ variant: "chess960" }))).toMatchObject({ kind: "playing", standard: false });
  });

  test.each(["mate", "resign", "outoftime", "aborted", "draw"])(
    "reads the bot as online when its last game ended by %s",
    (status) => {
      expect(decodeCurrentGame(game({ status }))).toEqual({ kind: "online" });
    },
  );

  test.each([
    ["a game id that is not a Lichess game id", game({ id: "../x" })],
    ["a game with no status", game({ status: undefined })],
    ["an error object", { error: "Not found" }],
    ["a list", [game({})]],
  ])("rejects %s", (_, json) => {
    expect(decodeCurrentGame(json)).toBeUndefined();
  });
});
