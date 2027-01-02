import { readFileSync } from "node:fs";

import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import type { Color } from "chessops/types";
import { makeUci, parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import { legalUciMoves } from "@/game/moves";

import { parseEngineLine, positionCommand, type SearchLine } from "./uci";

const stoneInfo = "info depth 12 score cp 34 nodes 181234 nps 1043210 time 173 pv e2e4 e7e5 g1f3";

const recorded = readFileSync(new URL("./testdata/stone-v2.0.0.txt", import.meta.url), "utf8").trim().split(/\r?\n/);

type RecordedLine = { readonly text: string; readonly start: Chess };

function startOf(command: string): Chess {
  const [fen = "", moves = ""] = command.replace("> position fen ", "").split(" moves");
  const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  (legalUciMoves(start, moves.split(" ").filter(Boolean)) ?? []).forEach((move) => start.play(move));
  return start;
}

function recordedLines(command: "info" | "bestmove"): RecordedLine[] {
  let start = Chess.default();
  return recorded.flatMap((text) => {
    if (text.startsWith("> position")) {
      start = startOf(text);
    }
    return text.startsWith(`${command} `) ? [{ text, start }] : [];
  });
}

function lineOf(text: string, turn: Color = "white"): SearchLine | undefined {
  const parsed = parseEngineLine(text, turn);
  return parsed.kind === "info" ? parsed.line : undefined;
}

function printed(line: SearchLine, turn: Color): string {
  const sign = turn === "white" ? 1 : -1;
  const value = line.score.kind === "cp" ? line.score.cp : line.score.moves;
  const pv = line.moves.length === 0 ? "" : ` pv ${line.moves.map(makeUci).join(" ")}`;
  return `info depth ${line.depth} score ${line.score.kind} ${sign * value + 0} nodes ${line.nodes}${pv}`;
}

describe("parseEngineLine on v2.0.0's own output", () => {
  test("keeps every depth, score, node count and move of each info line", () => {
    const lines = recordedLines("info");
    expect(lines.length).toBeGreaterThan(0);
    for (const { text, start } of lines) {
      const line = lineOf(text, start.turn);
      expect(line?.rank).toBe(1);
      expect(line && printed(line, start.turn)).toBe(text.replace(/ nps \d+ time \d+/, ""));
    }
  });

  test("writes the moves, castling included, as the site's move tree does", () => {
    const lines = recordedLines("info");
    expect(lines.some(({ text }) => text.includes("e1g1"))).toBe(true);
    for (const { text, start } of lines) {
      const moves = lineOf(text, start.turn)?.moves ?? [];
      expect(legalUciMoves(start, moves.map(makeUci))).toEqual(moves);
    }
  });

  test("reads each bestmove, and none from a finished position", () => {
    for (const { text, start } of recordedLines("bestmove")) {
      const parsed = parseEngineLine(text, start.turn);
      const move = parsed.kind === "bestmove" ? parsed.move : undefined;
      expect(move === undefined ? "0000" : makeUci(move)).toBe(text.replace("bestmove ", ""));
      expect(move === undefined).toBe(start.isEnd());
    }
  });
});

describe("parseEngineLine", () => {
  test("reads the score of Stone's info line, already from White's view with White to move", () => {
    expect(parseEngineLine(stoneInfo, "white")).toMatchObject({ kind: "info", score: { kind: "cp", cp: 34 } });
  });

  test("turns a score for Black to move into White's view once, at the boundary", () => {
    const score = { kind: "cp", cp: -34 };
    expect(parseEngineLine(stoneInfo, "black")).toMatchObject({ kind: "info", score, line: { score } });
  });

  test.each([
    ["info depth 9 score mate 3 nodes 5000 nps 1000000 time 5 pv d1h5", "white", { kind: "mate", moves: 3 }],
    ["info depth 9 score mate -2 nodes 5000 nps 1000000 time 5 pv g8f6", "black", { kind: "mate", moves: 2 }],
    ["info depth 9 score mate 4 nodes 5000 nps 1000000 time 5 pv h4e1", "black", { kind: "mate", moves: -4 }],
  ] as const)("reads a mate score: %s with %s to move", (line, turn, score) => {
    expect(parseEngineLine(line, turn)).toMatchObject({ kind: "info", score });
  });

  test("reads the info line of a root with no legal move, which has no pv", () => {
    expect(parseEngineLine("info depth 1 score cp 0 nodes 1 nps 1000 time 1", "white")).toEqual({
      kind: "info",
      score: { kind: "cp", cp: 0 },
      line: { depth: 1, rank: 1, score: { kind: "cp", cp: 0 }, nodes: 1, moves: [] },
    });
  });

  test("reads the rank of a line among several, and the first rank when the engine names none", () => {
    expect(lineOf("info depth 7 multipv 2 score cp 18 nodes 900 nps 90000 time 10 pv d2d4")).toEqual({
      depth: 7,
      rank: 2,
      score: { kind: "cp", cp: 18 },
      nodes: 900,
      moves: [{ from: parseSquare("d2"), to: parseSquare("d4") }],
    });
    expect(lineOf(stoneInfo.replace("score", "multipv 1 score"))).toEqual(lineOf(stoneInfo));
  });

  test.each([
    "info depth 0 score mate 0",
    "info score cp 34 nodes 100 pv e2e4",
    "info depth 3 score cp 34 nodes many pv e2e4",
    "info depth 3 multipv x score cp 34 nodes 100 pv e2e4",
  ])("keeps the score of a line without a readable depth, rank or node count, and no line: %j", (text) => {
    expect(parseEngineLine(text, "white")).toMatchObject({ kind: "info", line: undefined });
  });

  test("ends the moves at the first one it can't read", () => {
    expect(lineOf("info depth 3 score cp 34 nodes 100 pv e2e4 e9e5 g1f3")?.moves.map(makeUci)).toEqual(["e2e4"]);
  });

  test.each([
    "info string position rejected: move 1 \"e2e5\": not a legal move",
    "info string score cp 50",
    "info depth 3 score lowerbound 20",
    "info depth 3 score cp",
    "info depth 3 score cp 1.5",
    "info depth 3 nodes 100",
    "uciok",
    "readyok",
    "id name Stone 0.3.0",
    "option name Hash type spin default 16 min 1 max 32768",
    "",
  ])("passes over a line that carries no score or move: %j", (line) => {
    expect(parseEngineLine(line, "white")).toEqual({ kind: "other" });
  });

  test("reads Stone's chosen move", () => {
    expect(parseEngineLine("bestmove g1f3", "white")).toEqual({
      kind: "bestmove",
      move: { from: parseSquare("g1"), to: parseSquare("f3") },
    });
  });

  test("reads a promotion", () => {
    expect(parseEngineLine("bestmove a2a1n", "black")).toEqual({
      kind: "bestmove",
      move: { from: parseSquare("a2"), to: parseSquare("a1"), promotion: "knight" },
    });
  });

  test.each(["bestmove 0000", "bestmove", "bestmove Q@f7", "bestmove e9e4"])(
    "reads %j as a bestmove without a move",
    (line) => {
      expect(parseEngineLine(line, "white")).toEqual({ kind: "bestmove", move: undefined });
    },
  );
});

describe("positionCommand", () => {
  test("sends the starting FEN and every move since, castling as the king's move", () => {
    const moves = [
      { from: parseSquare("e2"), to: parseSquare("e4") },
      { from: parseSquare("e7"), to: parseSquare("e5") },
      { from: parseSquare("e1"), to: parseSquare("g1") },
      { from: parseSquare("b2"), to: parseSquare("a1"), promotion: "queen" as const },
    ];
    expect(positionCommand(INITIAL_FEN, moves)).toBe(`position fen ${INITIAL_FEN} moves e2e4 e7e5 e1g1 b2a1q`);
  });

  test("sends an empty move list before the first move", () => {
    expect(positionCommand(INITIAL_FEN, [])).toBe(`position fen ${INITIAL_FEN} moves`);
  });
});
