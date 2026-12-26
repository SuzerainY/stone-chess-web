import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { describe, expect, test } from "vitest";

import type { Line } from "@/game/rules";

import { entersConversion, inConversion, materialPhase } from "./conversion";

const position = (fen: string): Chess => Chess.fromSetup(parseFen(fen).unwrap()).unwrap();

const lineOf = (...fens: readonly string[]): Line => {
  const positions = fens.map(position);
  return { positions, current: positions[positions.length - 1] ?? Chess.default() };
};

const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

describe("materialPhase", () => {
  test.each([
    ["the start position", start, 24],
    ["a queen against a bare king", "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", 4],
    ["kings and pawns", "8/pp6/8/4k3/8/8/PP6/4K3 w - - 0 1", 0],
  ])("counts %s as phase %i", (_, fen, phase) => {
    expect(materialPhase(position(fen))).toBe(phase);
  });
});

describe("entersConversion", () => {
  test.each([
    ["a queen against a bare king", "8/8/8/4k3/8/8/8/3QK3 w - - 0 1"],
    ["a rook against a bare king, exactly a rook up", "8/8/8/4k3/8/8/8/3RK3 w - - 0 1"],
    ["a rook and knight against a king and pawns", "8/pp6/8/4k3/8/8/8/3RKN2 w - - 0 1"],
    ["a queen and rook against a bare king with pawns on the board", "8/8/4k3/8/8/8/PP6/Q2RK3 w - - 0 1"],
    ["a lead of 1,000 against a rook, the opponent's last piece", "r3k3/ppppppp1/8/8/8/8/8/Q2RKRB1 w - - 0 1"],
    ["a lead of 1,000 at material phase 8", "1n2k1n1/8/8/8/8/8/PP6/Q2RK3 w - - 0 1"],
    ["a lead of 1,500 at any phase", "1nb1kbnr/ppppppp1/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1"],
  ])("enters for %s", (_, fen) => {
    expect(entersConversion(position(fen), "white")).toBe(true);
  });

  test.each([
    ["a queen won early, with the board full", "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"],
    ["a lead of 1,400 with the board otherwise full", "1nb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1"],
    ["a lead of 1,000 against two knights at material phase 9", "1n2k1n1/p7/8/8/8/8/8/Q2RKB2 w - - 0 1"],
    ["a rook against a king and pawn, less than a rook up", "8/p7/8/4k3/8/8/8/3RK3 w - - 0 1"],
    ["a lead of 900 in an ending", "6n1/8/4k3/8/8/8/1pp5/Q2RK3 w - - 0 1"],
    ["a rook against a knight", "6n1/8/8/4k3/8/8/8/3RK3 w - - 0 1"],
    ["the losing side of a queen against a bare king", "8/8/8/4k3/8/8/8/3QK3 b - - 0 1"],
  ])("does not enter for %s", (_, fen) => {
    const mover = fen.includes(" b ") ? "black" : "white";
    expect(entersConversion(position(fen), mover)).toBe(false);
  });
});

describe("inConversion", () => {
  const enters = "8/8/4k3/8/8/8/8/Q2RK3 w - - 0 1";
  const leadOf700 = "8/8/4k3/8/8/8/1rpp4/Q2RK3 w - - 0 1";
  const leadOf600 = "8/8/4k3/8/8/8/1rppp3/Q2RK3 w - - 0 1";
  const blackToMove = "8/8/4k3/8/8/8/1r6/Q2RK3 b - - 0 1";

  test("is off when no position of the mover's has entered", () => {
    expect(inConversion(lineOf(start, leadOf700), "white")).toBe(false);
  });

  test("stays on while the lead is at least 700 after entering", () => {
    expect(inConversion(lineOf(enters, blackToMove, leadOf700), "white")).toBe(true);
  });

  test("leaves once the lead falls below 700, and stays off until it enters again", () => {
    expect(inConversion(lineOf(enters, leadOf600, leadOf700), "white")).toBe(false);
    expect(inConversion(lineOf(enters, leadOf600, enters), "white")).toBe(true);
  });

  test("reads only the mover's own positions", () => {
    const blackEnters = "8/8/4K3/8/8/8/8/q2rk3 b - - 0 1";
    expect(inConversion(lineOf(blackEnters, leadOf700), "white")).toBe(false);
    expect(inConversion(lineOf(blackEnters, leadOf700), "black")).toBe(true);
  });
});
