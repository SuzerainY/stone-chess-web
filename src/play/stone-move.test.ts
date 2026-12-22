import { Chess } from "chessops/chess";
import { INITIAL_FEN } from "chessops/fen";
import { parseSquare } from "chessops/util";
import { describe, expect, test } from "vitest";

import type { SearchOutcome, SearchRequest } from "@/engine/engine";

import { legalMoveCount } from "@/game/moves";

import { lineOf, newGame, playPlayerMove, type PlayGame } from "./game";
import type { HorizonStrength } from "./horizon";
import { horizonStrengths } from "./levels";
import { nodeKey, tableMoves } from "./opening-table";
import { openingPositions } from "./opening-variety";
import { chooseStoneMove, searchWhile, strengthMove, type StoneSearch } from "./stone-move";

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
