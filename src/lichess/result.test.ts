import { describe, expect, test } from "vitest";

import { lichessContent } from "@/content/lichess";

import { hasResult, type Color, type GameStatus, type ResultStatus } from "./game";
import { resultOf } from "./result";

const copy = lichessContent.live.results;

function line(status: ResultStatus, winner: Color | undefined, botColor: Color): string {
  const result = resultOf(status, winner, botColor, copy);
  return `${result.score} · ${result.sentence}`;
}

describe("resultOf", () => {
  test.each<[ResultStatus, Color | undefined, Color, string]>([
    ["mate", "white", "white", "1–0 · StoneChessGo won by checkmate"],
    ["mate", "white", "black", "1–0 · StoneChessGo lost by checkmate"],
    ["mate", "black", "black", "0–1 · StoneChessGo won by checkmate"],
    ["resign", "black", "white", "0–1 · StoneChessGo lost by resignation"],
    ["resign", "white", "white", "1–0 · StoneChessGo won by resignation"],
    ["outoftime", "white", "white", "1–0 · StoneChessGo won on time"],
    ["outoftime", "white", "black", "1–0 · StoneChessGo lost on time"],
    ["outoftime", undefined, "black", "½–½ · Draw: time ran out, but the other side could not checkmate"],
    ["timeout", "black", "black", "0–1 · StoneChessGo won: its opponent left the game"],
    ["timeout", "white", "black", "1–0 · StoneChessGo lost: it left the game"],
    ["stalemate", undefined, "white", "½–½ · Draw by stalemate"],
    ["draw", undefined, "white", "½–½ · Draw"],
    ["insufficientMaterialClaim", undefined, "black", "½–½ · Draw by insufficient material"],
    ["cheat", "white", "black", "1–0 · Game ended by Lichess"],
    ["unknownFinish", undefined, "white", "½–½ · Game over"],
    ["variantEnd", "black", "white", "0–1 · Game over"],
  ])("words %s with winner %s for the bot as %s", (status, winner, botColor, expected) => {
    expect(line(status, winner, botColor)).toBe(expected);
  });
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
