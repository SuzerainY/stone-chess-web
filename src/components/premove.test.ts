import { describe, expect, test } from "vitest";

import { clearsPremove, premoveAction } from "./premove";

describe("premoveAction", () => {
  test("plays the premove when Stone's move hands the turn to the visitor", () => {
    expect(premoveAction(40, 41, "white", "white")).toBe("play");
  });

  test.each([
    ["the game has ended", 40, 41, "white", undefined],
    ["a normal promotion is being picked", 41, 41, "white", undefined],
    ["a takeback during Stone's turn", 41, 40, "white", "white"],
    ["a takeback of two plies", 42, 40, "white", "white"],
    ["a new game", 41, 0, "black", "white"],
    ["the first position the board shows", undefined, 0, "black", "white"],
  ] as const)("cancels the premove when %s", (_, shownPly, ply, turn, movable) => {
    expect(premoveAction(shownPly, ply, turn, movable)).toBe("cancel");
  });

  test.each([
    ["the visitor's own move hands the turn to Stone", 40, 41, "black", "white"],
    ["the same position is shown again", 41, 41, "black", "white"],
    ["the visitor's turn is shown again", 41, 41, "white", "white"],
    ["two plies arrive at once", 40, 42, "white", "white"],
  ] as const)("keeps the premove when %s", (_, shownPly, ply, turn, movable) => {
    expect(premoveAction(shownPly, ply, turn, movable)).toBe("keep");
  });
});

describe("clearsPremove", () => {
  test("clears the premove on Escape", () => {
    expect(clearsPremove("Escape", false)).toBe(true);
  });

  test("leaves the premove when Escape already closed something else, such as the resign confirmation", () => {
    expect(clearsPremove("Escape", true)).toBe(false);
  });

  test("ignores other keys", () => {
    expect(clearsPremove("Enter", false)).toBe(false);
  });
});
