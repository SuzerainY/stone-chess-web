import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { decodeStreamLine, type StreamLine } from "./stream-line";

const botId = "stonechessgo";

function fixtureLines(name: string): readonly string[] {
  return readFileSync(new URL(`./testdata/${name}`, import.meta.url), "utf8").trim().split("\n");
}

function decodeAll(lines: readonly string[]): readonly (StreamLine | undefined)[] {
  return lines.map((line) => decodeStreamLine(line, botId));
}

describe("decodeStreamLine on a recorded finished game", () => {
  const decoded = decodeAll(fixtureLines("finished-game.ndjson"));

  test("decodes the first line as the game head, with the bot's colour", () => {
    expect(decoded[0]).toEqual({
      kind: "head",
      head: {
        id: "OX0b37XU",
        createdAt: 1796706850134,
        speed: "rapid",
        rated: true,
        botColor: "black",
        players: {
          white: { id: "opponentbot", name: "OpponentBot", title: "BOT", rating: 1862, provisional: false },
          black: { id: "stonechessgo", name: "StoneChessGo", title: "BOT", rating: 2300, provisional: true },
        },
      },
    });
  });

  test("decodes every middle line as a position", () => {
    expect(decoded.slice(1, -1).every((line) => line?.kind === "position")).toBe(true);
  });

  test("decodes the starting position with no last move", () => {
    expect(decoded[1]).toEqual({
      kind: "position",
      position: {
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        turn: "white",
        ply: 0,
        lastMove: undefined,
        clocks: { white: 600, black: 600 },
      },
    });
  });

  test("decodes the last move, the side to move and the clocks of a position", () => {
    expect(decoded.at(-2)).toEqual({
      kind: "position",
      position: {
        fen: "8/ppk3p1/2pp4/8/1P5P/P7/1r5b/4K1r1 w - - 1 42",
        turn: "white",
        ply: 82,
        lastMove: { from: "g5", to: "g1", promotion: undefined },
        clocks: { white: 788, black: 158 },
      },
    });
  });

  test("decodes the last line as the end record", () => {
    expect(decoded.at(-1)).toEqual({ kind: "end", end: { id: "OX0b37XU", status: "mate", winner: "black" } });
  });
});

describe("decodeStreamLine on a recorded live game", () => {
  test("decodes every line, with the bot found as Black", () => {
    const decoded = decodeAll(fixtureLines("live-game.ndjson"));
    expect(decoded.every((line) => line !== undefined)).toBe(true);
    expect(decoded[0]?.kind === "head" && decoded[0].head.botColor).toBe("black");
  });
});

describe("decodeStreamLine on single lines", () => {
  test.each([
    ["queen", "e7e8q"],
    ["rook", "e7e8r"],
    ["bishop", "e7e8b"],
    ["knight", "e7e8n"],
  ])("reads a promotion to a %s", (role, uci) => {
    const line = decodeStreamLine(`{"fen":"4Q3/8/8/8/8/8/8/k6K b - - 0 60","lm":"${uci}"}`, botId);
    expect(line).toMatchObject({ kind: "position", position: { lastMove: { from: "e7", to: "e8", promotion: role } } });
  });

  test("reads a position without clocks as one with no clocks", () => {
    const line = decodeStreamLine('{"fen":"8/8/8/8/8/8/8/k6K b - - 0 60","lm":"h2h1"}', botId);
    expect(line).toMatchObject({ kind: "position", position: { clocks: undefined } });
  });

  test("reads the empty objects sent after the end record as a flush", () => {
    expect(decodeStreamLine("{}", botId)).toEqual({ kind: "flush" });
  });

  test("reads an end record with no winner as a draw", () => {
    const line = decodeStreamLine('{"id":"abcdEFGH","status":{"id":34,"name":"draw"}}', botId);
    expect(line).toEqual({ kind: "end", end: { id: "abcdEFGH", status: "draw", winner: undefined } });
  });

  test.each([
    ["text that is not JSON", "{"],
    ["a JSON array", "[]"],
    ["a move outside the board", '{"fen":"8/8/8/8/8/8/8/k6K b - - 0 60","lm":"h2h9"}'],
    ["an unknown promotion", '{"fen":"8/8/8/8/8/8/8/k6K b - - 0 60","lm":"h2h1k"}'],
    ["a FEN with no side to move", '{"fen":"8/8/8/8/8/8/8/k6K","lm":"h2h1"}'],
    ["a FEN with no move number", '{"fen":"8/8/8/8/8/8/8/k6K b - - 0","lm":"h2h1"}'],
    ["a FEN with move number 0", '{"fen":"8/8/8/8/8/8/8/k6K b - - 0 0","lm":"h2h1"}'],
    ["an unknown status", '{"id":"abcdEFGH","status":{"id":99,"name":"exploded"}}'],
    ["an unknown winner", '{"id":"abcdEFGH","status":{"id":30,"name":"mate"},"winner":"red"}'],
    ["a malformed game id", '{"id":"abc","status":{"id":30,"name":"mate"}}'],
    [
      "a head without the bot",
      '{"id":"abcdEFGH","createdAt":1796706850134,"speed":"rapid","rated":true,"players":{"white":{"user":{"id":"a","name":"A"}},"black":{"user":{"id":"b","name":"B"}}}}',
    ],
    [
      "a head with an anonymous player",
      '{"id":"abcdEFGH","createdAt":1796706850134,"speed":"rapid","rated":true,"players":{"white":{"user":{"id":"stonechessgo","name":"StoneChessGo"}},"black":{}}}',
    ],
    [
      "a head without its creation time",
      '{"id":"abcdEFGH","speed":"rapid","rated":true,"players":{"white":{"user":{"id":"stonechessgo","name":"StoneChessGo"}},"black":{"user":{"id":"b","name":"B"}}}}',
    ],
    [
      "a head with an unknown speed",
      '{"id":"abcdEFGH","createdAt":1796706850134,"speed":"glacial","rated":true,"players":{"white":{"user":{"id":"stonechessgo","name":"StoneChessGo"}},"black":{"user":{"id":"b","name":"B"}}}}',
    ],
  ])("rejects %s", (_, text) => {
    expect(decodeStreamLine(text, botId)).toBeUndefined();
  });
});
