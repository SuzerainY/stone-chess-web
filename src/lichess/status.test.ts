import { describe, expect, test } from "vitest";

import { userIdOf } from "./game";
import { decodeStatus } from "./status";

const botId = "stonechessgo";

describe("decodeStatus", () => {
  test("reads a game in progress, with its time control", () => {
    const json = [{ id: botId, name: "StoneChessGo", online: true, playing: { id: "M2DMbQxu", clock: "10+5" } }];
    expect(decodeStatus(json, botId)).toEqual({
      kind: "playing",
      gameId: "M2DMbQxu",
      timeControl: "10+5",
      standard: true,
    });
  });

  test("marks a game in another variant as not standard", () => {
    const json = [{ id: botId, online: true, playing: { id: "M2DMbQxu", clock: "3+2", variant: "chess960" } }];
    expect(decodeStatus(json, botId)).toMatchObject({ kind: "playing", standard: false });
  });

  test("flags a game in progress that the status does not identify", () => {
    const json = [{ id: botId, name: "StoneChessGo", online: true, playing: true }];
    expect(decodeStatus(json, botId)).toEqual({ kind: "playingUnidentified" });
  });

  test("reads an online bot that is not playing", () => {
    expect(decodeStatus([{ id: botId, name: "StoneChessGo", online: true }], botId)).toEqual({ kind: "online" });
  });

  test("reads a bot with no online flag as offline", () => {
    expect(decodeStatus([{ id: botId, name: "StoneChessGo" }], botId)).toEqual({ kind: "offline" });
  });

  test("reads an empty list, as for a closed account, as offline", () => {
    expect(decodeStatus([], botId)).toEqual({ kind: "offline" });
  });

  test("ignores a game id that is not a Lichess game id", () => {
    expect(decodeStatus([{ id: botId, online: true, playing: { id: "../x" } }], botId)).toEqual({ kind: "online" });
  });

  test("rejects a response that is not a list", () => {
    expect(decodeStatus({ error: "Not found" }, botId)).toBeUndefined();
  });
});

describe("userIdOf", () => {
  test("is the lower-case username, as Lichess ids are", () => {
    expect(userIdOf("StoneChessGo")).toBe(botId);
  });
});
