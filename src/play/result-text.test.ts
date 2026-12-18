import { describe, expect, test } from "vitest";

import { playContent } from "@/content/play";

import type { GameEnd } from "./game";
import { endSentence, resultToken } from "./result-text";

const ends = playContent.result.ends;

describe("endSentence", () => {
  test.each([
    [{ reason: "checkmate", winner: "white" }, "white", "You won by checkmate"],
    [{ reason: "checkmate", winner: "white" }, "black", "Stone won by checkmate"],
    [{ reason: "timeout", winner: "black" }, "black", "You won on time"],
    [{ reason: "timeout", winner: "black" }, "white", "Stone won on time"],
    [{ reason: "timeout", winner: undefined }, "white", "Draw: time ran out, but the other side had no way to checkmate"],
    [{ reason: "resignation", winner: "white" }, "black", "You resigned"],
    [{ reason: "agreement", winner: undefined }, "white", "Draw agreed"],
    [{ reason: "stalemate", winner: undefined }, "black", "Draw by stalemate"],
    [{ reason: "insufficientMaterial", winner: undefined }, "black", "Draw: neither side can checkmate"],
    [{ reason: "fiftyMoves", winner: undefined }, "white", "Draw by the 50-move rule"],
    [{ reason: "threefold", winner: undefined }, "white", "Draw by threefold repetition"],
  ] as const)("says how %o ended for the player of %s", (end: GameEnd, player, sentence) => {
    expect(endSentence(end, player, ends)).toBe(sentence);
  });
});

describe("resultToken", () => {
  test.each([
    ["white", "1-0"],
    ["black", "0-1"],
    [undefined, "1/2-1/2"],
  ] as const)("writes a win for %s as %s", (winner, token) => {
    expect(resultToken(winner)).toBe(token);
  });
});
