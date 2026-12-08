import { describe, expect, test } from "vitest";

import { currentGameUrl, gamePageUrl, statusUrl } from "./endpoints";

describe("gamePageUrl", () => {
  test("links a game from White's side by default", () => {
    expect(gamePageUrl("M2DMbQxu", "white")).toBe("https://lichess.org/M2DMbQxu");
  });

  test("links a game from Black's side when the bot is Black", () => {
    expect(gamePageUrl("M2DMbQxu", "black")).toBe("https://lichess.org/M2DMbQxu/black");
  });
});

describe("statusUrl", () => {
  test("asks for the game id, time control and variant in one request", () => {
    expect(statusUrl("StoneChessGo")).toBe(
      "https://lichess.org/api/users/status?ids=StoneChessGo&withGameMetas=true",
    );
  });
});

describe("currentGameUrl", () => {
  test("asks for the current game without its moves, tags, clocks, evaluations or opening", () => {
    expect(currentGameUrl("StoneChessGo")).toBe(
      "https://lichess.org/api/user/StoneChessGo/current-game?moves=false&tags=false&clocks=false&evals=false&opening=false",
    );
  });
});
