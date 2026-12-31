import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import { parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";

import { legalMoveCount, legalMoves, legalUciMoves } from "@/game/moves";
import { replay } from "@/game/rules";

import { lineOf, newGame, playPlayerMove, type PlayGame } from "./game";
import type { HorizonStrength } from "./horizon";
import type { HorizonGame } from "./horizon-pick";
import { belowFullLevels, horizonStrengths, levelStrengths, type Strength } from "./levels";
import { nodeKey, tableMoves } from "./opening-table";
import { openingPositions } from "./opening-variety";
import { chooseStoneMove, levelMove, searchWhile, strengthMove, type StoneSearch } from "./stone-move";

const e2e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const e7e5 = { from: parseSquare("e7"), to: parseSquare("e5") };
const g1f3 = { from: parseSquare("g1"), to: parseSquare("f3") };

function recording(answer: SearchOutcome): { readonly search: StoneSearch; readonly requests: SearchRequest[] } {
  const requests: SearchRequest[] = [];
  return {
    requests,
    search: (request) => {
      requests.push(request);
      return Promise.resolve(answer);
    },
  };
}

function blackAfterE4(level: "club" | "full"): PlayGame {
  return playPlayerMove(newGame({ stoneColor: "black", level, control: "unlimited" }, Chess.default(), 0), e2e4, 0);
}

const queenAndRookUp = "8/8/4k3/8/8/8/8/Q2RK3 w - - 0 1";
const onlyMoveInConversion = "Q7/8/8/8/8/2k2p2/6pR/6BK w - - 0 1";

function gameFrom(fen: string, ucis: readonly string[]): HorizonGame {
  const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  const moves = legalUciMoves(start, ucis) ?? [];
  return { startFen: fen, moves, line: replay(start, moves) };
}

function firstMoveStone(): { readonly search: StoneSearch; readonly requests: SearchRequest[] } {
  const requests: SearchRequest[] = [];
  return {
    requests,
    search: (request) => {
      requests.push(request);
      return Promise.resolve({ kind: "move", move: g1f3, score: { kind: "cp", cp: 0 } });
    },
  };
}

const wonEnding = gameFrom(queenAndRookUp, ["e1e2", "e6e7"]);

const conversionRequest: SearchRequest = {
  position: `position fen ${queenAndRookUp} moves e1e2 e6e7`,
  go: "go nodes 50000",
  rootTurn: "white",
};

function convertingLevels(): readonly (readonly [string, Strength])[] {
  return belowFullLevels.map((level) => [level, levelStrengths[level]]);
}

describe("levelMove", () => {
  test.each(convertingLevels())(
    "%s converts a won ending with one search of the whole game, playing Stone's move",
    async (_, strength) => {
      const stone = firstMoveStone();
      const choice = await levelMove(wonEnding, strength, undefined, stone.search, () => 0, 0);
      expect(stone.requests).toEqual([conversionRequest]);
      expect(choice).toEqual({ kind: "move", move: g1f3 });
    },
  );

  test("searches Full strength's won ending on its own time", async () => {
    const stone = firstMoveStone();
    await levelMove(wonEnding, levelStrengths.full, undefined, stone.search, () => 0, 0);
    expect(stone.requests).toEqual([{ ...conversionRequest, go: "go movetime 3000" }]);
  });

  test("searches no conversion from the start position", async () => {
    const stone = firstMoveStone();
    await levelMove(gameFrom(INITIAL_FEN, []), horizonStrengths.beginner, undefined, stone.search, () => 0, 0);
    expect(stone.requests.map((request) => request.go)).not.toContain("go nodes 50000");
  });

  test("plays an only move in a won ending without a search", async () => {
    const stone = firstMoveStone();
    const game = gameFrom(onlyMoveInConversion, []);
    const choice = await levelMove(game, horizonStrengths.beginner, undefined, stone.search, () => 0, 0);
    expect(choice).toEqual({ kind: "move", move: legalMoves(game.line.current)[0] });
    expect(stone.requests).toEqual([]);
  });

  test.each([
    [{ kind: "cancelled" }, "cancelled"],
    [{ kind: "failed" }, "failed"],
  ] as const)("passes a conversion search's %o through as %s", async (answer: SearchOutcome, kind) => {
    const { search } = recording(answer);
    expect(await levelMove(wonEnding, horizonStrengths.casual, undefined, search, () => 0, 0)).toEqual({ kind });
  });
});

describe("chooseStoneMove", () => {
  test("takes Stone's first move from the table, without a search", async () => {
    const { search, requests } = recording({ kind: "failed" });
    const choice = await chooseStoneMove(blackAfterE4("club"), openingPositions, search, () => 0, 0);
    const node = openingPositions.get(nodeKey([e2e4]));
    expect(requests).toEqual([]);
    expect(choice).toEqual({ kind: "move", move: node === undefined ? undefined : tableMoves(node, "club")[0]?.move });
  });

  test("searches as the level always does off the table", async () => {
    const { search, requests } = recording({ kind: "move", move: g1f3, score: undefined });
    const start = newGame({ stoneColor: "white", level: "full", control: "unlimited" }, Chess.default(), 0);
    const game = playPlayerMove(playPlayerMove(start, e2e4, 0), e7e5, 0);
    const choice = await chooseStoneMove(game, openingPositions, search, () => 0, 0);
    expect(choice).toEqual({ kind: "move", move: g1f3, score: undefined });
    expect(requests).toEqual([
      { position: `position fen ${INITIAL_FEN} moves e2e4 e7e5`, go: "go movetime 3000", rootTurn: "white" },
    ]);
  });

  test("picks by horizon for a horizon strength, searching each of Stone's moves to the drawn depth", async () => {
    const { search, requests } = recording({ kind: "move", move: g1f3, score: { kind: "cp", cp: 0 } });
    const start = newGame({ stoneColor: "white", level: "club", control: "unlimited" }, Chess.default(), 0);
    const game = playPlayerMove(playPlayerMove(start, e2e4, 0), e7e5, 0);
    const deep: HorizonStrength = { ...horizonStrengths.casual, shares: [{ horizon: 3, share: 1 }] };
    const choice = await strengthMove(game, deep, search, () => 0.9, 0);
    expect(choice.kind).toBe("move");
    expect(requests).toHaveLength(legalMoveCount(lineOf(game).current));
    expect(requests[0]).toMatchObject({ go: "go depth 3", rootTurn: "black" });
  });

  test("passes on a cancelled or failed search", async () => {
    const game = newGame({ stoneColor: "white", level: "club", control: "unlimited" }, Chess.default(), 0);
    expect(await chooseStoneMove(game, new Map(), recording({ kind: "cancelled" }).search, () => 0, 0)).toEqual({
      kind: "cancelled",
    });
  });
});

describe("searchWhile", () => {
  const request: SearchRequest = { position: "position startpos", go: "go depth 1", rootTurn: "white" };
  const found: SearchOutcome = { kind: "move", move: g1f3, score: { kind: "cp", cp: 0 } };

  test("searches while the reply is current", async () => {
    const { search, requests } = recording(found);
    await expect(searchWhile(() => true, search)(request)).resolves.toEqual(found);
    expect(requests).toEqual([request]);
  });

  test("cancels without searching once the reply is superseded", async () => {
    const { search, requests } = recording(found);
    await expect(searchWhile(() => false, search)(request)).resolves.toEqual({ kind: "cancelled" });
    expect(requests).toEqual([]);
  });

  test("stops a horizon pick superseded between two of its searches", async () => {
    const requests: SearchRequest[] = [];
    let current = true;
    const supersededAfterOne: StoneSearch = (sent) => {
      requests.push(sent);
      current = false;
      return Promise.resolve(found);
    };
    const start = newGame({ stoneColor: "white", level: "club", control: "unlimited" }, Chess.default(), 0);
    const game = playPlayerMove(playPlayerMove(start, e2e4, 0), e7e5, 0);
    const guarded = searchWhile(() => current, supersededAfterOne);
    expect(await strengthMove(game, horizonStrengths.casual, guarded, () => 0.9, 0)).toEqual({ kind: "cancelled" });
    expect(requests).toHaveLength(1);
  });
});
