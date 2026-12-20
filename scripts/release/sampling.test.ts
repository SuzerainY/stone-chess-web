import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { describe, expect, test } from "vitest";

import type { Score } from "@/engine/score";
import { seededRandom } from "@/play/random";

import {
  bandOf,
  candidateFrom,
  formatSample,
  sampledPhase,
  samplePositions,
  shuffled,
  withinReferenceLimit,
} from "./sampling";

function position(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

const middlegameBoard = "r1bq1rk1/pp2b2p/2n1p3/2ppn1p1/4P3/2PP1N1P/PB1NBPP1/R2Q1RK1";
const rookEnding = "6k1/5ppp/8/8/8/8/5PPP/R5K1";

function middlegame(fullmove: number, turn: "w" | "b" = "w"): string {
  return `${middlegameBoard} ${turn} - - 3 ${fullmove} 1-0`;
}

const cp = (value: number): Score => ({ kind: "cp", cp: value });

describe("sampledPhase", () => {
  test.each([
    ["two rooks and two minor pieces, weight 6", "2r3k1/5ppp/2n5/8/8/2B5/5PPP/2R3K1 w - - 0 10", "ending"],
    ["a queen and two rooks, weight 8", "3rr1k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 12", "ending"],
    ["weight 9 at game ply 24", "3rr1k1/5ppp/8/8/8/8/5PPP/3QB1K1 w - - 0 13", "middlegame"],
    ["weight 9 at game ply 23", "3rr1k1/5ppp/8/8/8/8/5PPP/3QB1K1 b - - 0 12", undefined],
    ["the full material at ply 30", `${middlegameBoard} w - - 0 16`, "middlegame"],
  ])("puts %s in %s", (_case, fen, phase) => {
    expect(sampledPhase(position(fen))).toBe(phase);
  });
});

describe("bandOf", () => {
  test.each([
    [cp(0), 0],
    [cp(-59), 0],
    [cp(60), 1],
    [cp(-149), 1],
    [cp(150), 2],
    [cp(-280), 2],
    [cp(281), undefined],
    [{ kind: "mate", moves: 4 } as const, undefined],
  ])("puts %o in band %s", (score, band) => {
    expect(bandOf(score)).toBe(band);
  });
});

describe("candidateFrom", () => {
  test("reads a held-out line, its FEN then its result, and sets the halfmove clock to 0", () => {
    expect(candidateFrom(`${rookEnding} b - - 7 40 1/2-1/2`)).toEqual({
      fen: `${rookEnding} b - - 0 40`,
      phase: "ending",
      side: "black",
    });
  });

  test.each([
    ["the side to move in check", "R5k1/5pp1/8/8/8/8/5PPP/6K1 b - - 0 40 1-0"],
    ["five legal moves", "7k/p7/8/8/8/8/7P/K7 w - - 0 60 1-0"],
    ["a position too early for a middlegame", middlegame(10)],
    ["a line that is not a FEN", "not a fen 1-0"],
  ])("skips %s", (_case, line) => {
    expect(candidateFrom(line)).toBeUndefined();
  });
});

describe("shuffled", () => {
  test("is a permutation fixed by the seed", () => {
    const items = Array.from({ length: 50 }, (_, index) => index);
    const first = shuffled(items, seededRandom(7));
    expect([...first].sort((a, b) => a - b)).toEqual(items);
    expect(first).not.toEqual(items);
    expect(shuffled(items, seededRandom(7))).toEqual(first);
    expect(shuffled(items, seededRandom(8))).not.toEqual(first);
  });
});

describe("samplePositions", () => {
  test("fills each band at most five deep, skips mates, and orders by phase, band and side", async () => {
    const lines = Array.from({ length: 20 }, (_, index) => middlegame(20 + index));
    const scores = new Map(lines.map((line, index) => [candidateFrom(line)?.fen, index === 0 ? undefined : cp(index * 15)]));
    const sample = await samplePositions(lines, seededRandom(1), {
      reference: async () => cp(0),
      band: async (fen) => scores.get(fen),
    });
    expect(sample.bandScored).toBe(20);
    expect(sample.chosen.map((entry) => entry.band)).toEqual([0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    expect(sample.chosen.every((entry) => entry.phase === "middlegame" && entry.side === "white")).toBe(true);
  });

  test("stops scoring a phase and side whose bands are all full", async () => {
    const white = Array.from({ length: 24 }, (_, index) => middlegame(20 + index));
    const lines = [...white, middlegame(50, "b")];
    const bandScores = [10, 100, 200];
    let calls = 0;
    const sample = await samplePositions(lines, seededRandom(3), {
      reference: async () => cp(0),
      band: async (fen) => {
        calls += 1;
        return cp(bandScores[Number(fen.split(" ")[5]) % 3] ?? 0);
      },
    });
    expect(sample.chosen.filter((entry) => entry.side === "white")).toHaveLength(15);
    expect(sample.chosen.filter((entry) => entry.side === "black")).toHaveLength(1);
    expect(sample.bandScored).toBe(calls);
    expect(sample.referenceScored).toBe(calls);
    expect(calls).toBeLessThan(lines.length);
  });

  test("replaces a position v0.3.0 scores beyond 250 cp with the next one of its band, unscored by Stockfish", async () => {
    const lines = Array.from({ length: 12 }, (_, index) => middlegame(20 + index));
    const seed = 5;
    const band = async () => cp(30);
    const unscreened = await samplePositions(lines, seededRandom(seed), { reference: async () => cp(0), band });
    const dropped = unscreened.chosen[1]?.fen;
    let bandCalls = 0;
    const screened = await samplePositions(lines, seededRandom(seed), {
      reference: async (fen) => (fen === dropped ? cp(-251) : cp(250)),
      band: async () => {
        bandCalls += 1;
        return band();
      },
    });
    const kept = unscreened.chosen.filter((entry) => entry.fen !== dropped).map((entry) => entry.fen);
    expect(screened.chosen.map((entry) => entry.fen).slice(0, 4)).toEqual(kept);
    expect(screened.chosen).toHaveLength(5);
    expect(screened.chosen[4]?.fen).not.toBe(dropped);
    expect(bandCalls).toBe(screened.referenceScored - 1);
  });
});

describe("withinReferenceLimit", () => {
  test.each([
    [cp(250), true],
    [cp(-250), true],
    [cp(251), false],
    [cp(-251), false],
    [{ kind: "mate", moves: 9 } as const, false],
    [undefined, false],
  ])("keeps v0.3.0's score %o: %s", (score, within) => {
    expect(withinReferenceLimit(score)).toBe(within);
  });
});

describe("formatSample", () => {
  test("writes each position as a set line, under a note naming its phase and band", () => {
    const entry = (phase: "middlegame" | "ending", band: number, fen: string) =>
      ({ phase, band, fen, side: "white", cp: 0 }) as const;
    expect(
      formatSample([entry("middlegame", 0, "a"), entry("middlegame", 0, "b"), entry("middlegame", 2, "c"), entry("ending", 2, "d")]),
    ).toEqual([
      "# middlegame, |score| 0-59 cp",
      "middlegame fen a",
      "middlegame fen b",
      "# middlegame, |score| 150-280 cp",
      "middlegame fen c",
      "# ending, |score| 150-280 cp",
      "ending fen d",
    ]);
  });
});
