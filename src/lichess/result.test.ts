import { describe, expect, test } from "vitest";

import { lichessContent } from "@/content/lichess";

import { hasResult, type Color, type GameStatus, type ResultStatus } from "./game";
import { resultOf } from "./result";

const copy = lichessContent.live.results;

function shown(status: ResultStatus, winner: Color | undefined, botColor: Color): readonly [string | undefined, string] {
  const result = resultOf(status, winner, botColor, copy);
  return [result.score, result.sentence];
}

describe("resultOf", () => {
  test.each<[ResultStatus, Color | undefined, Color, string | undefined, string]>([
    ["mate", "white", "white", "1–0", "StoneChessGo won by checkmate"],
    ["mate", "white", "black", "1–0", "StoneChessGo lost by checkmate"],
    ["mate", "black", "black", "0–1", "StoneChessGo won by checkmate"],
    ["mate", undefined, "white", undefined, "Game over"],
    ["resign", "black", "white", "0–1", "StoneChessGo lost by resignation"],
    ["resign", "white", "white", "1–0", "StoneChessGo won by resignation"],
    ["resign", undefined, "black", undefined, "Game over"],
    ["outoftime", "white", "white", "1–0", "StoneChessGo won on time"],
    ["outoftime", "white", "black", "1–0", "StoneChessGo lost on time"],
    ["outoftime", undefined, "black", "½–½", "Draw: time ran out, but the other side had no way to checkmate"],
    ["timeout", "black", "black", "0–1", "StoneChessGo won: its opponent left the game"],
    ["timeout", "white", "black", "1–0", "StoneChessGo lost: it left the game"],
    ["timeout", undefined, "white", "½–½", "Draw: a player left the game"],
    ["stalemate", undefined, "white", "½–½", "Draw by stalemate"],
    ["draw", undefined, "white", "½–½", "Draw"],
    ["insufficientMaterialClaim", undefined, "black", "½–½", "Draw by insufficient material"],
    ["cheat", "white", "black", undefined, "Game ended by Lichess"],
    ["cheat", undefined, "black", undefined, "Game ended by Lichess"],
    ["unknownFinish", "white", "white", "1–0", "StoneChessGo won"],
    ["unknownFinish", "white", "black", "1–0", "StoneChessGo lost"],
    ["unknownFinish", undefined, "white", undefined, "Game over"],
    ["variantEnd", "black", "white", undefined, "Game over"],
    ["variantEnd", undefined, "white", undefined, "Game over"],
  ])("words %s with winner %s for the bot as %s: score %s, %s", (status, winner, botColor, score, sentence) => {
    expect(shown(status, winner, botColor)).toEqual([score, sentence]);
  });

  test.each<ResultStatus>(["stalemate", "draw", "insufficientMaterialClaim"])(
    "gives no score to a %s that names a winner, which would contradict the sentence",
    (status) => {
      expect(shown(status, "white", "white")[0]).toBeUndefined();
    },
  );
});

describe("hasResult", () => {
  test.each<[GameStatus, boolean]>([
    ["aborted", false],
    ["noStart", false],
    ["created", false],
    ["started", false],
    ["mate", true],
    ["draw", true],
  ])("is %s → %s", (status, expected) => {
    expect(hasResult(status)).toBe(expected);
  });
});
