import { describe, expect, test } from "vitest";

import { currentGameUrl, gamePageUrl, lastGamesUrl, statusUrl } from "./endpoints";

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
  test("asks for the moves, clocks, opening and final position, without tags or evaluations", () => {
    expect(currentGameUrl("StoneChessGo")).toBe(
      "https://lichess.org/api/user/StoneChessGo/current-game?moves=true&tags=false&clocks=true&evals=false&opening=true&lastFen=true",
    );
  });
});

describe("lastGamesUrl", () => {
  test("asks for the 10 newest finished games, which leave out aborted ones, with the current game's fields", () => {
    expect(lastGamesUrl("StoneChessGo")).toBe(
      "https://lichess.org/api/games/user/StoneChessGo?max=10&moves=true&tags=false&clocks=true&evals=false&opening=true&lastFen=true",
    );
  });
});
