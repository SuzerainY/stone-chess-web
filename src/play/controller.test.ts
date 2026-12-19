import { Chess } from "chessops/chess";
import { INITIAL_FEN, parseFen } from "chessops/fen";
import { isNormal, type NormalMove } from "chessops/types";
import { parseSquare, parseUci } from "chessops/util";
import { beforeEach, describe, expect, test } from "vitest";

import type { Engine, SearchOutcome, SearchRequest } from "@/engine/engine";
import { nodesAlong } from "@/game/tree";

import { createPlayController, type PlayController } from "./controller";
import { drawCheckGo } from "./draw-offer";
import { decodeRecord, type PlayRecord } from "./record";

type Timer = { readonly ms: number; readonly task: () => void; cancelled: boolean };

type Harness = {
  readonly controller: PlayController;
  readonly requests: SearchRequest[];
  readonly timers: Timer[];
  readonly saved: PlayRecord[];
  readonly restarts: () => number;
  readonly answer: (outcome: SearchOutcome) => void;
  readonly setNow: (now: number) => void;
};

function harness(): Harness {
  const requests: SearchRequest[] = [];
  const timers: Timer[] = [];
  const saved: PlayRecord[] = [];
  const answers: ((outcome: SearchOutcome) => void)[] = [];
  let restarts = 0;
  let now = 1_000;
  const engine: Engine = {
    search(request) {
      requests.push(request);
      return new Promise((resolve) => answers.push(resolve));
    },
    newGame() {},
    restart() {
      restarts += 1;
      answers.splice(0).forEach((resolve) => resolve({ kind: "cancelled" }));
    },
    dispose() {},
  };
  const controller = createPlayController({
    now: () => now,
    loadRecord: () => decodeRecord(null),
    saveRecord: (record) => saved.push(record),
    connectEngine: () => engine,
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
    h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, pastTheOpening);
  });

  test("asks Stone to search after the player's move, sending the start and every move", () => {
    h.controller.move(e2e4);
    expect(h.requests).toEqual([
      {
        position: `position fen ${pastTheOpeningFen} moves e2e4`,
        go: "go wtime 180000 btime 180000 winc 2000 binc 2000 nodes 400",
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
    expect(h.timers[0]?.ms).toBeGreaterThanOrEqual(600);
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

  test("records the result once, under the game's level", () => {
    h.controller.resign();
    h.controller.resign();
    expect(h.saved).toHaveLength(1);
    expect(h.saved[0]?.club).toEqual({ win: 0, draw: 0, loss: 1 });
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

describe("a draw offer in a level ending on the clock", () => {
  const rookEndingFen = "4r1k1/5pp1/7p/8/8/7P/5PP1/R5K1 w - - 0 40";
  const rookEnding = Chess.fromSetup(parseFen(rookEndingFen).unwrap()).unwrap();
  const startMs = 1_000;
  const searchMs = 300;
  let h: Harness;

  beforeEach(async () => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, rookEnding);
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
  let h: Harness;

  beforeEach(() => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, Chess.default());
    h.controller.move(e2e4);
  });

  async function answerEachRootMove(whiteCp: (position: string) => number) {
    for (let answered = 0; answered < h.requests.length; answered++) {
      const position = h.requests[answered]?.position ?? "";
      h.answer({ kind: "move", move: e2e4, score: { kind: "cp", cp: whiteCp(position) } });
      await flush();
    }
  }

  test("scores each legal reply with its own search at the level's node limit", async () => {
    expect(h.requests[0]?.go).toBe("go nodes 400");
    expect(h.requests[0]?.rootTurn).toBe("white");
    await answerEachRootMove(() => 0);
    expect(h.requests).toHaveLength(20);
    expect(new Set(h.requests.map((request) => request.position)).size).toBe(20);
    expect(h.requests.every((request) => request.position.startsWith(`position fen ${INITIAL_FEN} moves e2e4 `))).toBe(
      true,
    );
  });

  test("plays only a reply within the window of the best, from Stone's side of the board", async () => {
    await answerEachRootMove((position) => (position.endsWith(" e7e5") ? 0 : 100));
    h.timers[0]?.task();
    expect(sans(h.controller)).toEqual(["e4", "e5"]);
  });

  test("varies only Stone's first move at full strength, then searches normally", async () => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "full", control: "unlimited" }, Chess.default());
    h.controller.move(e2e4);
    expect(h.requests[0]?.go).toBe("go depth 8 nodes 50000");
    await answerEachRootMove((position) => (position.endsWith(" e7e5") ? 0 : 100));
    expect(h.requests).toHaveLength(20);
    h.timers.at(-1)?.task();
    expect(sans(h.controller)).toEqual(["e4", "e5"]);
    h.controller.move(g1f3);
    expect(h.requests).toHaveLength(21);
    expect(h.requests[20]).toEqual({
      position: `position fen ${INITIAL_FEN} moves e2e4 e7e5 g1f3`,
      go: "go movetime 3000",
      rootTurn: "black",
    });
  });

  test("stops scoring and restarts Stone when the player takes back", async () => {
    h.answer({ kind: "move", move: e2e4, score: { kind: "cp", cp: 0 } });
    await flush();
    h.controller.takeBack();
    await flush();
    expect(h.restarts()).toBe(1);
    expect(h.requests).toHaveLength(2);
    expect(sans(h.controller)).toEqual([]);
  });
});

describe("the visitor's premove", () => {
  const stoneMovesAt = 5_000;
  let h: Harness;

  beforeEach(async () => {
    h = harness();
    h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, pastTheOpening);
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
    h.controller.start({ stoneColor: "white", level: "club", control: "3+2" }, pastTheOpening);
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
      h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, start);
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
    h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, pastTheOpening);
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
    h.controller.start({ stoneColor: "black", level: "club", control: "3+2" }, pastTheOpening);
    h.controller.move(e2e4);
    h.controller.premove(e7e5);
    h.controller.move(e7e5);
    expect(sans(h.controller)).toEqual(["e4"]);
    expect(h.requests).toHaveLength(1);
  });
});
