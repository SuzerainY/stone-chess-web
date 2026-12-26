import { Chess } from "chessops/chess";
import { makeFen, parseFen } from "chessops/fen";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";
import { whiteView, type Score } from "@/engine/score";
import { legalMoves, legalUciMoves } from "@/game/moves";
import { replay } from "@/game/rules";

import { mateCp, materialCp, pickAmongTop, scoreClampCp, type HorizonStrength, type ScoredMove } from "./horizon";
import { pickByHorizon, type HorizonGame } from "./horizon-pick";
import { horizonStrengths } from "./levels";
import { seededRandom } from "./random";
import type { StoneSearch } from "./stone-move";

const randoms = [0, 0.1, 0.2, 0.3, 0.34, 0.36, 0.5, 0.65, 0.7, 0.9, 0.999];

function gameFrom(fen: string, ucis: readonly string[]): HorizonGame {
  const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  const moves = legalUciMoves(start, ucis) ?? [];
  return { startFen: fen, moves, line: replay(start, moves) };
}

function gameAt(fen: string): HorizonGame {
  return gameFrom(fen, []);
}

function gameAfter(ucis: readonly string[]): HorizonGame {
  return gameFrom(makeFen(Chess.default().toSetup()), ucis);
}

function positionOf(request: SearchRequest): Chess {
  const [, , ...rest] = request.position.split(" ");
  const at = rest.indexOf("moves");
  const start = Chess.fromSetup(parseFen(rest.slice(0, at).join(" ")).unwrap()).unwrap();
  return replay(start, legalUciMoves(start, rest.slice(at + 1)) ?? []).current;
}

function matesInOne(position: Chess): boolean {
  return legalMoves(position).some((move) => replay(position, [move]).current.isCheckmate());
}

function seenScore(position: Chess): Score {
  return matesInOne(position) ? { kind: "mate", moves: 1 } : { kind: "cp", cp: materialCp(position, position.turn) };
}

function fakeStone(): { readonly search: StoneSearch; readonly requests: SearchRequest[] } {
  const requests: SearchRequest[] = [];
  return {
    requests,
    search: (request) => {
      requests.push(request);
      const position = positionOf(request);
      const [move] = legalMoves(position);
      return Promise.resolve(
        move === undefined
          ? { kind: "failed" }
          : { kind: "move", move, score: whiteView(seenScore(position), position.turn) },
      );
    },
  };
}

function sequence(first: number, ...rest: number[]): () => number {
  const values = [first, ...rest];
  let at = 0;
  return () => values[at++ % values.length] ?? first;
}

async function picked(fen: string, strength: HorizonStrength, random: () => number): Promise<string> {
  const choice = await pickByHorizon(gameAt(fen), strength, fakeStone().search, random);
  return choice.kind === "move" ? makeUci(choice.move) : choice.kind;
}

function scriptedStone(scores: Readonly<Record<string, Score>>, otherwise: Score): StoneSearch {
  return (request) => {
    const last = request.position.split(" ").at(-1) ?? "";
    const score = scores[last] ?? otherwise;
    return Promise.resolve({ kind: "move", move: { from: 0, to: 8 }, score: whiteView(score, request.rootTurn) });
  };
}

const replierMatedInOne: Score = { kind: "mate", moves: -1 };

const seenMates = [
  ["game 445's Qxg7#", "2r2rk1/p4pbp/1pb1pP1B/5p2/2p5/2N3Q1/PP4PP/3R1RK1 w - - 0 25", {}, replierMatedInOne, ["g3g7"]],
  [
    "Qxa7#",
    "k6r/p2Q2bp/2Np1p2/1p2p3/4P3/2P5/5PPP/5RK1 w - - 2 25",
    { f1a1: replierMatedInOne },
    { kind: "cp", cp: -1300 },
    ["d7a7"],
  ],
  ["h8=Q# or h8=R#", "8/6QP/8/8/4K3/7k/n7/r7 w - - 1 90", {}, replierMatedInOne, ["h7h8q", "h7h8r"]],
  [
    "the longest defence, Kg3",
    "4r1k1/7p/4p1P1/5q2/6K1/4p3/4p3/q7 w - - 1 51",
    { g4h4: { kind: "mate", moves: 1 }, g4g3: { kind: "mate", moves: 2 } },
    replierMatedInOne,
    ["g4g3"],
  ],
] as const satisfies readonly (readonly [string, string, Readonly<Record<string, Score>>, Score, readonly string[]])[];

const ownMateInOne = "6k1/5ppp/8/8/3n4/8/8/R2RK3 w - - 0 1";
const mateForABishop = "6kB/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1";
const onlyTheBishopMates = "6kB/8/6K1/8/8/8/8/R7 b - - 0 1";
const blunderCp = 200;
const queenAndRookUp = "8/8/4k3/8/8/8/8/Q2RK3 w - - 0 1";
const onlyMoveInConversion = "Q7/8/8/8/8/2k2p2/6pR/6BK w - - 0 1";

describe("never-rules", () => {
  test.each(Object.entries(horizonStrengths))("%s never misses its own mate in 1", async (_, strength) => {
    for (const random of randoms) {
      expect(await picked(ownMateInOne, strength, sequence(random))).toBe("a1a8");
    }
  });

  test.each(
    Object.entries(horizonStrengths).flatMap(([level, strength]) =>
      [mateForABishop, onlyTheBishopMates].map((fen) => [level, fen, strength] as const),
    ),
  )("%s never walks into a mate in 1 when a move avoids it, even for a bishop, from %s", async (_, fen, strength) => {
    for (const random of randoms) {
      for (const pick of randoms) {
        expect(await picked(fen, strength, sequence(random, pick))).not.toBe("g8h8");
      }
    }
  });

  test.each(
    Object.entries(horizonStrengths).flatMap(([level, strength]) =>
      seenMates.map(
        ([name, fen, scores, otherwise, moves]) => [level, name, fen, scores, otherwise, moves, strength] as const,
      ),
    ),
  )("%s plays %s whenever it sees a mate", async (_, __, fen, scores, otherwise, moves, strength) => {
    const seen = new Set<string>();
    for (const random of randoms) {
      for (const pick of [0, 0.5, 0.999]) {
        const stone = scriptedStone(scores, otherwise);
        const choice = await pickByHorizon(gameAt(fen), strength, stone, sequence(random, pick));
        seen.add(choice.kind === "move" ? makeUci(choice.move) : choice.kind);
      }
    }
    expect([...seen].sort()).toEqual(moves);
  });

  test("plays a move scoring the best whenever the best is a mate, at any K and temperature", () => {
    const random = seededRandom(11);
    const mateOrCp = () =>
      random() < 0.5 ? Math.sign(random() - 0.5) * (mateCp - 1 - Math.floor(random() * 5)) : (random() - 0.5) * 3000;
    const misses: { readonly best: number; readonly picked: number | undefined }[] = [];
    let mates = 0;
    for (let trial = 0; trial < 2_000; trial++) {
      const scored: [ScoredMove, ...ScoredMove[]] = [{ move: { from: 0, to: 8 }, cp: mateOrCp() }];
      for (let square = 1; square < 2 + Math.floor(random() * 30); square++) {
        scored.push({ move: { from: square, to: square + 8 }, cp: mateOrCp() });
      }
      const move = pickAmongTop(scored, 1 + Math.floor(random() * 8), 10 + random() * 200, random());
      const best = Math.max(...scored.map((candidate) => candidate.cp));
      const picked = scored[move.from]?.cp;
      mates += Math.abs(best) > scoreClampCp ? 1 : 0;
      misses.push(...(Math.abs(best) > scoreClampCp && picked !== best ? [{ best, picked }] : []));
    }
    expect(mates).toBeGreaterThan(500);
    expect(misses).toEqual([]);
  });

  test("never plays a move it sees as a blunder, at any K and temperature", () => {
    const random = seededRandom(7);
    for (let trial = 0; trial < 2_000; trial++) {
      const score = (square: number): ScoredMove => ({
        move: { from: square, to: square + 8 },
        cp: Math.round((random() - 0.5) * 1200),
      });
      const scored: [ScoredMove, ...ScoredMove[]] = [score(0)];
      for (let square = 1; square < 2 + Math.floor(random() * 30); square++) {
        scored.push(score(square));
      }
      const move = pickAmongTop(scored, 1 + Math.floor(random() * 8), 10 + random() * 200, random());
      const best = Math.max(...scored.map((candidate) => candidate.cp));
      expect(best - (scored[move.from]?.cp ?? -Infinity)).toBeLessThan(blunderCp);
    }
  });
});

describe("pickByHorizon", () => {
  test("searches each legal move once from the opponent's side, with the whole history, to the drawn depth", async () => {
    const stone = fakeStone();
    const game = gameAfter(["e2e4", "e7e5"]);
    const deep: HorizonStrength = { ...horizonStrengths.casual, shares: [{ horizon: 3, share: 1 }] };
    await pickByHorizon(game, deep, stone.search, () => 0.9);
    expect(stone.requests).toHaveLength(legalMoves(game.line.current).length);
    expect(new Set(stone.requests.map((request) => request.go))).toEqual(new Set(["go depth 3"]));
    expect(new Set(stone.requests.map((request) => request.rootTurn))).toEqual(new Set(["black"]));
    expect(stone.requests[0]?.position).toMatch(/^position fen \S+ w KQkq - 0 1 moves e2e4 e7e5 \S+$/);
  });

  test("searches to depth 1 for a glance, and never searches a move that ends the game", async () => {
    const stone = fakeStone();
    await pickByHorizon(gameAt(ownMateInOne), horizonStrengths.beginner, stone.search, () => 0);
    expect(new Set(stone.requests.map((request) => request.go))).toEqual(new Set(["go depth 1"]));
    expect(stone.requests.map((request) => request.position)).not.toContain(`position fen ${ownMateInOne} moves a1a8`);
    expect(stone.requests).toHaveLength(legalMoves(gameAt(ownMateInOne).line.current).length - 1);
  });

  test("plays an only move without a search", async () => {
    const stone = fakeStone();
    const onlyMove = gameAt("7k/8/8/8/8/8/6q1/7K w - - 0 1");
    const choice = await pickByHorizon(onlyMove, horizonStrengths.casual, stone.search, () => 0);
    expect(choice).toEqual({ kind: "move", move: { from: 7, to: 14 } });
    expect(stone.requests).toEqual([]);
  });

  test.each(Object.entries(horizonStrengths))(
    "%s converts a won ending with one search of the whole game, playing Stone's move",
    async (_, strength) => {
      const stone = fakeStone();
      const game = gameFrom(queenAndRookUp, ["e1e2", "e6e7"]);
      const choice = await pickByHorizon(game, strength, stone.search, () => 0);
      expect(stone.requests).toEqual([
        { position: `position fen ${queenAndRookUp} moves e1e2 e6e7`, go: "go nodes 50000", rootTurn: "white" },
      ]);
      expect(choice).toEqual({ kind: "move", move: legalMoves(game.line.current)[0] });
    },
  );

  test("searches no conversion from the start position", async () => {
    const stone = fakeStone();
    await pickByHorizon(gameAfter([]), horizonStrengths.beginner, stone.search, () => 0);
    expect(stone.requests.map((request) => request.go)).not.toContain("go nodes 50000");
  });

  test.each([
    [{ kind: "cancelled" }, "cancelled"],
    [{ kind: "failed" }, "failed"],
  ] as const)("passes a conversion search's %o through as %s", async (answer: SearchOutcome, kind) => {
    const search: StoneSearch = () => Promise.resolve(answer);
    expect(await pickByHorizon(gameAt(queenAndRookUp), horizonStrengths.casual, search, () => 0)).toEqual({ kind });
  });

  test("plays an only move in a won ending without a search", async () => {
    const stone = fakeStone();
    const choice = await pickByHorizon(gameAt(onlyMoveInConversion), horizonStrengths.beginner, stone.search, () => 0);
    expect(choice).toEqual({ kind: "move", move: { from: 15, to: 14 } });
    expect(stone.requests).toEqual([]);
  });

  test.each([
    [{ kind: "cancelled" }, "cancelled"],
    [{ kind: "failed" }, "failed"],
    [{ kind: "move", move: { from: 52, to: 36 }, score: undefined }, "failed"],
  ] as const)("stops at the first search that answers %o, with %s", async (answer: SearchOutcome, kind) => {
    const requests: SearchRequest[] = [];
    const search: StoneSearch = (request) => {
      requests.push(request);
      return Promise.resolve(answer);
    };
    expect(await pickByHorizon(gameAfter([]), horizonStrengths.casual, search, () => 0)).toEqual({ kind });
    expect(requests).toHaveLength(1);
  });
});
