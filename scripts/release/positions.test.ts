import { makeFen } from "chessops/fen";
import { describe, expect, test } from "vitest";

import { seededRandom } from "@/play/random";

import { parsePositionLine, parsePositionSet, phases, readPositionSet, searchPosition, setLine } from "./positions";

const italian = "opening startpos moves e2e4 e7e5 g1f3 b8c6 f1c4";
const rookEnding = "ending fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40";
const castled = "middlegame fen r3k2r/pppq1ppp/2n1bn2/3pp3/3PP3/2N1BN2/PPPQ1PPP/R3K2R w KQkq - 0 9 moves e1g1 e8c8";

describe("readPositionSet", () => {
  test("reads the committed set: 30 positions in each phase", async () => {
    const positions = await readPositionSet();
    const counts = phases.map((phase) => positions.filter((position) => position.phase === phase).length);
    expect(counts).toEqual([30, 30, 30]);
  });
});

describe("parsePositionLine", () => {
  test("reads a line of moves from the standard start, keeping its phase, moves and final position", () => {
    const parsed = parsePositionLine(7, italian);
    expect(parsed.kind).toBe("ok");
    if (parsed.kind !== "ok") {
      return;
    }
    expect(parsed.position.line).toBe(7);
    expect(parsed.position.phase).toBe("opening");
    expect(parsed.position.moves).toHaveLength(5);
    expect(makeFen(parsed.position.position.toSetup())).toBe(
      "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    );
    expect(searchPosition(parsed.position)).toBe(
      "position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 moves e2e4 e7e5 g1f3 b8c6 f1c4",
    );
  });

  test.each([
    [rookEnding, "position fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40 moves"],
    [castled, "position fen r3k2r/pppq1ppp/2n1bn2/3pp3/3PP3/2N1BN2/PPPQ1PPP/R3K2R w KQkq - 0 9 moves e1g1 e8c8"],
    ["  ending   fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40  ", "position fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40 moves"],
  ])("reads %s as the search %s", (source, search) => {
    const parsed = parsePositionLine(1, source);
    expect(parsed.kind === "ok" && searchPosition(parsed.position)).toBe(search);
  });

  test.each([
    ["an unknown phase", "endgame fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40", "phase"],
    ["no position", "opening", "start"],
    ["a FEN with missing clocks", "ending fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - -", "start"],
    ["text after the FEN that is not moves", "ending fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40 e2e4", "start"],
    ["text after startpos that is not moves", "opening startpos e2e4", "start"],
    ["an impossible FEN", "ending fen 6k1/5ppp/8/8/8/8/5PPP/R5KK w - - 0 40", "fen"],
    ["an illegal move", "opening startpos moves e2e5", "move"],
    ["a move in SAN", "opening startpos moves e4", "move"],
    ["castling written as king takes rook", "middlegame fen r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 9 moves e1h1", "move"],
    ["a promotion without its piece", "ending fen 8/4P1k1/8/8/8/8/8/4K3 w - - 0 50 moves e7e8", "move"],
    ["a capital letter in a move", "opening startpos moves E2E4", "move"],
    ["a line that ends the game", "opening startpos moves f2f3 e7e5 g2g4 d8h4", "gameOver"],
  ])("refuses %s", (_case, source, problem) => {
    expect(parsePositionLine(1, source)).toEqual({ kind: "error", problem });
  });
});

describe("parsePositionSet", () => {
  test("reads every line, with LF or CRLF endings, numbering lines from 1", () => {
    const parsed = parsePositionSet(`${italian}\r\n${rookEnding}\n${castled}\n`);
    expect(parsed.kind === "ok" && parsed.positions.map((position) => [position.line, position.phase])).toEqual([
      [1, "opening"],
      [2, "ending"],
      [3, "middlegame"],
    ]);
  });

  test("skips note lines that start with #, counting them in line numbers", () => {
    const parsed = parsePositionSet(`# source: by hand\n${rookEnding}\n# more\n${italian}\n`);
    expect(parsed.kind === "ok" && parsed.positions.map((position) => position.line)).toEqual([2, 4]);
  });

  test.each([
    ["a note mark that does not start the line", ` # note\n${rookEnding}\n`, 1, "phase"],
    ["a blank line", `${italian}\n\n${rookEnding}\n`, 2, "phase"],
    ["the same position twice", `${rookEnding}\n${italian}\n${rookEnding}\n`, 3, "duplicate"],
    [
      "one position reached by two move orders",
      "opening startpos moves g1f3 g8f6 b1c3\nopening startpos moves b1c3 g8f6 g1f3\n",
      2,
      "duplicate",
    ],
  ])("refuses %s, naming its line", (_case, text, line, problem) => {
    expect(parsePositionSet(text)).toEqual({ kind: "error", line, problem });
  });
});

const mutationAlphabet = " \t\r\n/-0123456789abcdefghknpqrwxBKNPQRmovestarpfn";

function mutated(source: string, random: () => number): string {
  const characters = [...source];
  const edits = 1 + Math.floor(random() * 4);
  for (let edit = 0; edit < edits; edit += 1) {
    const at = Math.floor(random() * (characters.length + 1));
    const character = mutationAlphabet[Math.floor(random() * mutationAlphabet.length)] ?? " ";
    const kind = Math.floor(random() * 3);
    characters.splice(at, kind === 0 ? 0 : 1, ...(kind === 2 ? [] : [character]));
  }
  return characters.join("");
}

describe("parsePositionLine on mutated input", () => {
  test("never throws, and whatever it accepts reads back as the same position", () => {
    const random = seededRandom(20261218);
    let accepted = 0;
    for (let round = 0; round < 3000; round += 1) {
      const sources = [italian, rookEnding, castled];
      const source = mutated(sources[round % sources.length] ?? italian, random);
      const parsed = parsePositionLine(1, source);
      if (parsed.kind === "ok") {
        accepted += 1;
        const again = parsePositionLine(1, setLine(parsed.position));
        expect(again.kind === "ok" && searchPosition(again.position)).toBe(searchPosition(parsed.position));
      }
    }
    expect(accepted).toBeGreaterThan(20);
  });
});
