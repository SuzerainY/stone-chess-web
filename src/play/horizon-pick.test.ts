import { Chess } from "chessops/chess";
import { makeFen, parseFen } from "chessops/fen";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";
import { whiteView, type Score } from "@/engine/score";
import { legalMoves, legalUciMoves } from "@/game/moves";
import { replay } from "@/game/rules";

import { materialCp, pickAmongTop, type HorizonStrength, type ScoredMove } from "./horizon";
import { pickByHorizon, type HorizonGame } from "./horizon-pick";
import { horizonStrengths } from "./levels";
import { seededRandom } from "./random";
import type { StoneSearch } from "./stone-move";

const randoms = [0, 0.1, 0.2, 0.3, 0.34, 0.36, 0.5, 0.65, 0.7, 0.9, 0.999];

function gameAt(fen: string): HorizonGame {
  const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  return { startFen: fen, moves: [], line: replay(start, []) };
}

function gameAfter(ucis: readonly string[]): HorizonGame {
  const start = Chess.default();
  const moves = legalUciMoves(start, ucis) ?? [];
  return { startFen: makeFen(start.toSetup()), moves, line: replay(start, moves) };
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

const ownMateInOne = "6k1/5ppp/8/8/3n4/8/8/R2RK3 w - - 0 1";
const mateForABishop = "6kB/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1";
const onlyTheBishopMates = "6kB/8/6K1/8/8/8/8/R7 b - - 0 1";
const blunderCp = 200;

describe("never-rules", () => {
  test.each(Object.entries(horizonStrengths))("%s never misses its own mate in 1", async (_, strength) => {
    for (const random of randoms) {
      expect(await picked(ownMateInOne, strength, sequence(random))).toBe("a1a8");
    }
  });

  test.each([mateForABishop, onlyTheBishopMates])(
    "Casual never walks into a mate in 1 when a move avoids it, even for a bishop, from %s",
    async (fen) => {
      for (const random of randoms) {
        for (const pick of randoms) {
          expect(await picked(fen, horizonStrengths.casual, sequence(random, pick))).not.toBe("g8h8");
        }
      }
    },
  );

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
  test("at a glance, Beginner can take a bishop and walk into a mate in 1", async () => {
    expect(await picked(mateForABishop, horizonStrengths.beginner, sequence(0, 0.9))).toBe("g8h8");
  });

  test("searches each legal move once from the opponent's side, with the whole history, to the drawn depth", async () => {
    const stone = fakeStone();
    const game = gameAfter(["e2e4", "e7e5"]);
    await pickByHorizon(game, horizonStrengths.casual, stone.search, () => 0.9);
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
