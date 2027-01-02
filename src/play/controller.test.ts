import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import { isNormal, type NormalMove } from "chessops/types";
import { makeUci, parseSquare, parseUci } from "chessops/util";
import { beforeEach, describe, expect, test } from "vitest";

import type { Engine, SearchOutcome, SearchRequest } from "@/engine/engine";
import { nodesAlong } from "@/game/tree";

import { createPlayController, type EngineStatus, type PlayController } from "./controller";
import { drawCheckGo } from "./draw-offer";
import { replyWaits, type LevelId } from "./levels";
import { nodeKey, tableMoves } from "./opening-table";
import { openingPositions } from "./opening-variety";
import { decodeRecord, type PlayRecord } from "./record";

type Timer = { readonly ms: number; readonly task: () => void; cancelled: boolean };

type Harness = {
  readonly controller: PlayController;
  readonly requests: SearchRequest[];
  readonly timers: Timer[];
  readonly saved: PlayRecord[];
  readonly restarts: () => number;
  readonly disposals: () => number;
  readonly connections: ((status: EngineStatus) => void)[];
  readonly answer: (outcome: SearchOutcome) => void;
  readonly setNow: (now: number) => void;
};

function harness(): Harness {
  const requests: SearchRequest[] = [];
  const timers: Timer[] = [];
  const saved: PlayRecord[] = [];
  const answers: ((outcome: SearchOutcome) => void)[] = [];
  const connections: ((status: EngineStatus) => void)[] = [];
  let restarts = 0;
  let disposals = 0;
  let now = 1_000;
  const engine: Engine = {
    search(request) {
      requests.push(request);
      return new Promise((resolve) => answers.push(resolve));
    },
    stop() {},
    newGame() {},
    restart() {
      restarts += 1;
      answers.splice(0).forEach((resolve) => resolve({ kind: "cancelled" }));
    },
    dispose() {
      disposals += 1;
    },
  };
  const controller = createPlayController({
    now: () => now,
    loadRecord: () => decodeRecord(null),
    saveRecord: (record) => saved.push(record),
    connectEngine: (onStatus) => {
      connections.push(onStatus);
      return { ...engine };
    },
    every: () => () => undefined,
    after: (ms, task) => {
      const timer: Timer = { ms, task, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
    seed: () => 1,
  });
  controller.connect();
  return {
    controller,
    requests,
    timers,
    saved,
    restarts: () => restarts,
    disposals: () => disposals,
    connections,
    answer: (outcome) => answers.shift()?.(outcome),
    setNow: (value) => {
      now = value;
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const pastTheOpeningFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 20";
const pastTheOpening = Chess.fromSetup(parseFen(pastTheOpeningFen).unwrap()).unwrap();
const e2e4 = { from: parseSquare("e2"), to: parseSquare("e4") };
const e7e5 = { from: parseSquare("e7"), to: parseSquare("e5") };
const g1f3 = { from: parseSquare("g1"), to: parseSquare("f3") };

function sans(controller: PlayController): string[] {
  const game = controller.view().game;
  return game === undefined ? [] : nodesAlong(game.tree, game.path).map((node) => node.san);
}

describe("the play controller", () => {
  let h: Harness;

  beforeEach(() => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, pastTheOpening);
  });

  test("asks Stone to search after the player's move, sending the start and every move", () => {
    h.controller.move(e2e4);
    expect(h.requests).toEqual([
      {
        position: `position fen ${pastTheOpeningFen} moves e2e4`,
        go: "go wtime 180000 btime 180000 winc 2000 binc 2000 nodes 820",
        rootTurn: "black",
      },
    ]);
  });

  test("plays Stone's move after the pacing delay and announces it", async () => {
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e7e5, score: { kind: "cp", cp: -20 } });
    await flush();
    expect(sans(h.controller)).toEqual(["e4"]);
    expect(h.timers).toHaveLength(1);
    expect(h.timers[0]?.ms).toBeGreaterThanOrEqual(replyWaits.middlegame.minMs);
    expect(h.timers[0]?.ms).toBeLessThan(replyWaits.middlegame.maxMs);
    h.timers[0]?.task();
    expect(sans(h.controller)).toEqual(["e4", "e5"]);
    expect(h.controller.view().announcement).toBe("Stone played e5.");
  });

  test("restarts Stone and drops its search when the player takes back while it thinks", async () => {
    h.controller.move(e2e4);
    h.controller.takeBack();
    await flush();
    expect(h.restarts()).toBe(1);
    expect(sans(h.controller)).toEqual([]);
    h.controller.move(e2e4);
    expect(h.requests).toHaveLength(2);
  });

  test("cancels a paced reply when the player resigns, without restarting Stone", async () => {
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e7e5, score: undefined });
    await flush();
    h.controller.resign();
    expect(h.timers[0]?.cancelled).toBe(true);
    expect(h.restarts()).toBe(0);
    h.timers[0]?.task();
    expect(sans(h.controller)).toEqual(["e4"]);
  });

  test.each([
    ["the player leaves", (controller: PlayController) => controller.leave()],
    ["the player takes back", (controller: PlayController) => controller.takeBack()],
    [
      "a new game starts",
      (controller: PlayController) =>
        controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, pastTheOpening),
    ],
  ])("cancels a paced reply when %s", async (_, act) => {
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e7e5, score: undefined });
    await flush();
    act(h.controller);
    expect(h.timers[0]?.cancelled).toBe(true);
    expect(h.restarts()).toBe(0);
    h.timers[0]?.task();
    expect(sans(h.controller)).not.toContain("e5");
  });

  test("caps the wait at a fortieth of Stone's time left and 0.8 of its increment", async () => {
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e7e5, score: undefined });
    await flush();
    h.timers[0]?.task();
    h.controller.move(g1f3);
    h.setNow(171_000);
    h.answer({ kind: "move", move: { from: parseSquare("b8"), to: parseSquare("c6") }, score: undefined });
    await flush();
    expect(h.timers[1]?.ms).toBe(0);
    h.timers[1]?.task();
    h.controller.move({ from: parseSquare("f1"), to: parseSquare("b5") });
    h.answer({ kind: "move", move: { from: parseSquare("a7"), to: parseSquare("a6") }, score: undefined });
    await flush();
    expect(h.timers[2]?.ms).toBe(12_000 / 40 + 0.8 * 2_000);
  });

  test("records the result once, under the game's level", () => {
    h.controller.resign();
    h.controller.resign();
    expect(h.saved).toHaveLength(1);
    expect(h.saved[0]?.strongClub).toEqual({ win: 0, draw: 0, loss: 1 });
    expect(h.controller.view().announcement).toBe("You resigned");
  });

  test("marks Stone as failed when its move is not legal on the board", async () => {
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e2e4, score: undefined });
    await flush();
    expect(h.controller.view().engine).toBe("failed");
  });

  async function offerAfterE4E5() {
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e7e5, score: undefined });
    await flush();
    h.timers[0]?.task();
    h.controller.offerDraw();
  }

  test("scores the offered position with a fresh short search from the player's side", async () => {
    await offerAfterE4E5();
    expect(h.requests[1]).toEqual({
      position: `position fen ${pastTheOpeningFen} moves e2e4 e7e5`,
      go: drawCheckGo,
      rootTurn: "white",
    });
    expect(h.controller.view().drawOffer).toBe("considering");
  });

  test("says when Stone declines a draw", async () => {
    await offerAfterE4E5();
    h.answer({ kind: "move", move: e2e4, score: { kind: "cp", cp: 0 } });
    await flush();
    expect(h.controller.view().drawOffer).toBe("declined");
    expect(h.controller.view().game?.end).toBeUndefined();
  });

  test("agrees a draw when its own score of the offered position is -0.3 or worse", async () => {
    await offerAfterE4E5();
    h.answer({ kind: "move", move: e2e4, score: { kind: "cp", cp: 45 } });
    await flush();
    expect(h.controller.view().game?.end).toEqual({ reason: "agreement", winner: undefined });
  });

  test("drops the draw check and answers the move when the player moves while Stone considers", async () => {
    await offerAfterE4E5();
    h.controller.move({ from: parseSquare("g1"), to: parseSquare("f3") });
    await flush();
    expect(h.restarts()).toBe(1);
    expect(h.controller.view().drawOffer).toBe("none");
    expect(h.requests[2]?.position).toBe(`position fen ${pastTheOpeningFen} moves e2e4 e7e5 g1f3`);
  });
});

describe("a game started after Stone failed", () => {
  const settings = { stoneColor: "black", level: "strongClub", control: "3+2" } as const;

  test("connects a new Stone, which answers the first move", () => {
    const h = harness();
    h.connections[0]?.("failed");
    h.controller.start(settings, pastTheOpening);
    expect(h.disposals()).toBe(1);
    expect(h.connections).toHaveLength(2);
    expect(h.controller.view().engine).toBe("loading");
    h.connections[1]?.("ready");
    expect(h.controller.view().engine).toBe("ready");
    h.controller.move(e2e4);
    expect(h.requests).toHaveLength(1);
  });

  test("says so when the new Stone fails too", () => {
    const h = harness();
    h.connections[0]?.("failed");
    h.controller.start(settings, pastTheOpening);
    h.connections[1]?.("failed");
    expect(h.controller.view().engine).toBe("failed");
  });

  test("ignores what the old Stone still reports", () => {
    const h = harness();
    h.connections[0]?.("failed");
    h.controller.start(settings, pastTheOpening);
    h.connections[1]?.("ready");
    h.connections[0]?.("failed");
    expect(h.controller.view().engine).toBe("ready");
  });

  test("keeps the Stone it has when nothing failed", () => {
    const h = harness();
    h.connections[0]?.("ready");
    h.controller.start(settings, pastTheOpening);
    expect(h.connections).toHaveLength(1);
    expect(h.disposals()).toBe(0);
  });
});

describe("a draw offer in a level ending on the clock", () => {
  const rookEndingFen = "4r1k1/5pp1/7p/8/8/7P/5PP1/R5K1 w - - 0 40";
  const rookEnding = Chess.fromSetup(parseFen(rookEndingFen).unwrap()).unwrap();
  const startMs = 1_000;
  const searchMs = 300;
  let h: Harness;

  beforeEach(async () => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, rookEnding);
    h.controller.move({ from: parseSquare("g1"), to: parseSquare("h2") });
    h.answer({ kind: "move", move: { from: parseSquare("g8"), to: parseSquare("h7") }, score: undefined });
    await flush();
    h.timers[0]?.task();
  });

  async function offerWithPlayerMsLeft(playerMs: number) {
    h.setNow(startMs + 180_000 - playerMs);
    h.controller.offerDraw();
    h.setNow(startMs + 180_000 - playerMs + searchMs);
    h.answer({ kind: "move", move: e2e4, score: { kind: "cp", cp: 0 } });
    await flush();
  }

  test("is agreed when the player's clock showed half of Stone's as they offered, though it ran on during the search", async () => {
    await offerWithPlayerMsLeft(90_000);
    expect(h.controller.view().game?.end).toEqual({ reason: "agreement", winner: undefined });
  });

  test("is declined when the player's clock showed less than half of Stone's as they offered", async () => {
    await offerWithPlayerMsLeft(89_999);
    expect(h.controller.view().drawOffer).toBe("declined");
    expect(h.controller.view().game?.end).toBeUndefined();
  });
});

describe("Stone's opening moves", () => {
  function tableUcis(path: readonly NormalMove[], level: LevelId): string[] {
    const node = openingPositions.get(nodeKey(path));
    return node === undefined ? [] : tableMoves(node, level).map((entry) => makeUci(entry.move));
  }

  function lastUci(controller: PlayController): string | undefined {
    const game = controller.view().game;
    const last = game === undefined ? undefined : nodesAlong(game.tree, game.path).at(-1)?.move;
    return last === undefined ? undefined : makeUci(last);
  }

  async function tableReply(level: LevelId): Promise<Timer | undefined> {
    const h = harness();
    h.controller.start({ stoneColor: "black", level, control: "3+2" }, Chess.default());
    h.controller.move(e2e4);
    await flush();
    expect(h.requests).toEqual([]);
    expect(h.timers).toHaveLength(1);
    const timer = h.timers[0];
    timer?.task();
    expect(tableUcis([e2e4], level)).toContain(lastUci(h.controller));
    return timer;
  }

  test.each(["club", "strongClub"] as const)(
    "plays %s's reply to 1.e4 from the opening table, without a search, after the opening wait",
    async (level) => {
      const timer = await tableReply(level);
      expect(timer?.ms).toBeGreaterThanOrEqual(replyWaits.opening.minMs);
      expect(timer?.ms).toBeLessThan(replyWaits.opening.maxMs);
    },
  );

  test("plays full strength's reply to 1.e4 from the opening table, without a search, after 1 s", async () => {
    expect((await tableReply("full"))?.ms).toBe(1_000);
  });

  test("tops a quick full-strength search up to 0.6 s, counting the search's own time", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "black", level: "full", control: "3+2" }, pastTheOpening);
    h.controller.move(e2e4);
    h.setNow(1_250);
    h.answer({ kind: "move", move: e7e5, score: undefined });
    await flush();
    expect(h.timers[0]?.ms).toBe(350);
  });

  test("plays White's first move from the opening table as soon as the game starts", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "white", level: "strongClub", control: "unlimited" }, Chess.default());
    await flush();
    expect(h.requests).toEqual([]);
    h.timers[0]?.task();
    expect(tableUcis([], "strongClub")).toContain(lastUci(h.controller));
  });

  test("varies only Stone's first move: the next one is the level's own search", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "black", level: "full", control: "unlimited" }, Chess.default());
    h.controller.move(e2e4);
    await flush();
    h.timers[0]?.task();
    const reply = lastUci(h.controller);
    h.controller.move(g1f3);
    expect(h.requests).toEqual([
      { position: `position fen ${INITIAL_FEN} moves e2e4 ${reply} g1f3`, go: "go movetime 3000", rootTurn: "black" },
    ]);
  });

  test("drops a paced table move when the player takes back", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, Chess.default());
    h.controller.move(e2e4);
    await flush();
    h.controller.takeBack();
    expect(h.timers[0]?.cancelled).toBe(true);
    expect(h.restarts()).toBe(0);
    expect(sans(h.controller)).toEqual([]);
  });
});

describe("the visitor's premove", () => {
  const stoneMovesAt = 5_000;
  let h: Harness;

  beforeEach(async () => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, pastTheOpening);
    h.controller.move(e2e4);
    h.answer({ kind: "move", move: e7e5, score: undefined });
    await flush();
  });

  function stoneMoves() {
    h.setNow(stoneMovesAt);
    h.timers[0]?.task();
  }

  test("is charged only the time from Stone's move to the premove, and earns the increment", () => {
    stoneMoves();
    h.setNow(stoneMovesAt + 4);
    h.controller.premove(g1f3);
    expect(sans(h.controller)).toEqual(["e4", "e5", "Nf3"]);
    expect(h.controller.view().game?.clock?.remaining.white).toBe(180_000 - 4 + 2_000);
  });

  test("keeps Stone's move announced, since it plays in the moment that move shows", () => {
    stoneMoves();
    h.controller.premove(g1f3);
    expect(h.controller.view().announcement).toBe("Stone played e5.");
  });

  test("shows Stone's move and starts the visitor's clock in one update", () => {
    const shown: (number | undefined)[] = [];
    h.controller.subscribe(() => shown.push(h.controller.view().game?.path.length));
    stoneMoves();
    expect(shown).toEqual([2]);
    expect(h.controller.view().game?.clock).toMatchObject({ running: "white", since: stoneMovesAt });
  });

  test.each([
    ["a move whose piece has gone", { from: parseSquare("e2"), to: parseSquare("e4") }],
    ["a move onto a square its own side holds", { from: parseSquare("d1"), to: parseSquare("d2") }],
  ])("drops %s without playing it or asking Stone", (_, move) => {
    stoneMoves();
    h.controller.premove(move);
    h.controller.move(move);
    expect(sans(h.controller)).toEqual(["e4", "e5"]);
    expect(h.requests).toHaveLength(1);
    expect(h.controller.view().game?.clock?.running).toBe("white");
  });
});

describe("a premove made before Stone's first move", () => {
  test("is free like any first move: it earns no increment and the clocks start after it", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "white", level: "strongClub", control: "3+2" }, pastTheOpening);
    h.answer({ kind: "move", move: e2e4, score: undefined });
    await flush();
    h.setNow(3_000);
    h.timers[0]?.task();
    h.setNow(3_004);
    h.controller.premove(e7e5);
    expect(h.controller.view().game?.clock).toMatchObject({
      remaining: { white: 180_000, black: 180_000 },
      running: "white",
      since: 3_004,
    });
  });
});

function uciMove(uci: string): NormalMove {
  const move = parseUci(uci);
  if (move === undefined || !isNormal(move)) {
    throw new Error(`not a normal move: ${uci}`);
  }
  return move;
}

describe("a premove when Stone's move ends the game", () => {
  test.each([
    ["checkmate", "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 10", "d8h4", "e2e4"],
    ["stalemate", "7k/8/8/8/8/8/5q2/7K b - - 0 60", "f2g3", "h1g1"],
    ["fiftyMoves", "7k/8/8/8/8/8/8/R6K b - - 99 80", "h8g7", "a1a7"],
    ["insufficientMaterial", "7k/8/8/8/8/5n2/8/6NK b - - 0 60", "f3g1", "h1g2"],
  ] as const)(
    "is never played after %s, and the visitor's clock never starts",
    async (reason, fen, stoneMove, premove) => {
      const h = harness();
      const start = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
      h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, start);
      h.answer({ kind: "move", move: uciMove(stoneMove), score: undefined });
      await flush();
      h.timers[0]?.task();
      h.controller.premove(uciMove(premove));
      const game = h.controller.view().game;
      expect(game?.path).toHaveLength(1);
      expect(game?.end?.reason).toBe(reason);
      expect(game?.clock?.running).toBeUndefined();
    },
  );
});

describe("a premove when Stone's move repeats the position a third time", () => {
  test("is never played, and the visitor's clock never starts", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, pastTheOpening);
    const shuffle = [
      ["g1f3", "g8f6"],
      ["f3g1", "f6g8"],
      ["g1f3", "g8f6"],
      ["f3g1", "f6g8"],
    ] as const;
    for (const [visitor, stone] of shuffle) {
      h.controller.move(uciMove(visitor));
      h.answer({ kind: "move", move: uciMove(stone), score: undefined });
      await flush();
      h.timers.at(-1)?.task();
    }
    h.controller.premove(g1f3);
    const game = h.controller.view().game;
    expect(game?.path).toHaveLength(8);
    expect(game?.end?.reason).toBe("threefold");
    expect(game?.clock?.running).toBeUndefined();
  });
});

describe("a move made while Stone is to move", () => {
  test("is not played, even when it is legal for Stone", () => {
    const h = harness();
    h.controller.start({ stoneColor: "black", level: "strongClub", control: "3+2" }, pastTheOpening);
    h.controller.move(e2e4);
    h.controller.premove(e7e5);
    h.controller.move(e7e5);
    expect(sans(h.controller)).toEqual(["e4"]);
    expect(h.requests).toHaveLength(1);
  });
});

describe("a horizon reply superseded between two of its searches", () => {
  test("sends no further search, so the next game's own search is never superseded", async () => {
    const h = harness();
    h.controller.start({ stoneColor: "white", level: "beginner", control: "unlimited" }, pastTheOpening);
    await flush();
    expect(h.requests).toHaveLength(1);
    expect(h.requests[0]?.go).toMatch(/^go depth \d$/);
    h.answer({ kind: "move", move: e7e5, score: { kind: "cp", cp: 0 } });
    h.controller.start({ stoneColor: "white", level: "strongClub", control: "unlimited" }, pastTheOpening);
    await flush();
    expect(h.requests.slice(1).map((request) => request.go)).toEqual(["go movetime 3000 nodes 820"]);
  });
});
