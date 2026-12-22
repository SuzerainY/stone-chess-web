import { describe, expect, test } from "vitest";

import {
  bookFormat,
  bookOpenings,
  combinedScore,
  eloEstimate,
  eloFromScore,
  eloText,
  estimateText,
  extendedDecision,
  fastchessArgs,
  firstDecision,
  firstGuessNodes,
  matchScore,
  readMatch,
  resetText,
  type GameRecord,
} from "./drift";

type Finish = { result: string; termination?: string };

function event(fields: object): string {
  return JSON.stringify(fields);
}

function tournament(rounds: readonly (readonly [Finish, Finish])[], reason = "completed"): string {
  const lines = [event({ event: "tournament_started", schema: 1 })];
  rounds.forEach((pair, index) => {
    pair.forEach((finish, colour) => {
      const game = 2 * index + colour + 1;
      const [white, black] = colour === 0 ? ["new", "base"] : ["base", "new"];
      lines.push(event({ event: "game_started", game, round: index + 1, white, black }));
      lines.push(event({ event: "move", game, ply: 1, move: "e2e4" }));
      lines.push(
        event({ event: "game_finished", game, result: finish.result, termination: finish.termination ?? "normal", reason: "r" }),
      );
    });
  });
  lines.push(event({ event: "tournament_finished", reason }));
  return `${lines.join("\n")}\n`;
}

const draw: Finish = { result: "1/2-1/2" };
const whiteWins: Finish = { result: "1-0" };
const blackWins: Finish = { result: "0-1" };

function games(text: string): readonly GameRecord[] {
  const match = readMatch(text, (text.match(/game_started/g) ?? []).length / 2);
  if (match.kind === "invalid") {
    throw new Error(match.problems.join("; "));
  }
  return match.games;
}

describe("readMatch", () => {
  test("reads every finished game with its round and players", () => {
    expect(games(tournament([[whiteWins, draw]]))).toEqual([
      { game: 1, round: 1, white: "new", black: "base", result: "1-0" },
      { game: 2, round: 1, white: "base", black: "new", result: "1/2-1/2" },
    ]);
  });

  test.each([
    ["an illegal move", tournament([[{ result: "0-1", termination: "illegal_move" }, draw]]), "game 1 ended by illegal_move"],
    ["a time forfeit", tournament([[draw, { result: "1-0", termination: "time_forfeit" }]]), "game 2 ended by time_forfeit"],
    ["a disconnect", tournament([[{ result: "0-1", termination: "disconnect" }, draw]]), "game 1 ended by disconnect"],
    ["a tournament that stopped", tournament([[draw, draw]], "crash"), "the tournament did not complete"],
    ["an aborted game", `${tournament([[draw, draw]])}${event({ event: "game_aborted", game: 3 })}\n`, "a game was aborted"],
  ])("finds %s invalid", (_case, text, problem) => {
    const match = readMatch(text, 1);
    expect(match.kind === "invalid" && match.problems.join("; ")).toContain(problem);
  });

  test("finds a run invalid when games are missing, as after a crash", () => {
    const match = readMatch(tournament([[draw, draw]]), 2);
    expect(match.kind === "invalid" && match.problems).toEqual(["2 games finished, not 4"]);
  });

  test("finds a round invalid unless each build had each colour once", () => {
    const text = tournament([[draw, draw]]).replace('"white":"base","black":"new"', '"white":"new","black":"base"');
    const match = readMatch(text, 1);
    expect(match.kind === "invalid" && match.problems).toEqual(["round 1 is not one game with each colour"]);
  });
});

describe("matchScore and the Elo estimate", () => {
  test("counts the new build's results and its points in each pair", () => {
    const score = matchScore(games(tournament([[whiteWins, draw], [blackWins, whiteWins], [draw, blackWins]])));
    expect(score).toEqual({ wins: 2, draws: 2, losses: 2, pairs: [0.75, 0, 0.75] });
  });

  test("adds the extension's games to the first run's, keeping every pair", () => {
    const first = { wins: 1, draws: 2, losses: 1, pairs: [0.75, 0.25] };
    const second = { wins: 0, draws: 2, losses: 0, pairs: [0.5] };
    expect(combinedScore(first, second)).toEqual({ wins: 1, draws: 4, losses: 1, pairs: [0.75, 0.25, 0.5] });
  });

  test.each([
    [0.5, 0],
    [0.75, 190.8485],
    [0.25, -190.8485],
    [1, Infinity],
    [0, -Infinity],
  ])("turns a score of %f into %f Elo", (score, elo) => {
    expect(eloFromScore(score)).toBeCloseTo(elo, 3);
  });

  test("gives a 95% interval from the spread of pair scores", () => {
    const estimate = eloEstimate({ wins: 0, draws: 0, losses: 0, pairs: [1, 0.5, 0.5, 0] });
    expect(estimate.delta).toBeCloseTo(0, 6);
    expect(estimate.high).toBeCloseTo(eloFromScore(0.5 + 1.959964 * Math.sqrt(0.125 / 4)), 6);
    expect(estimate.low).toBeCloseTo(-estimate.high, 6);
  });

  test("has no spread when every pair scores the same", () => {
    expect(eloEstimate({ wins: 0, draws: 4, losses: 0, pairs: [0.5, 0.5] })).toEqual({ delta: 0, low: 0, high: 0 });
  });

  test("prints the games, results, delta and interval", () => {
    const score = { wins: 3, draws: 1, losses: 0, pairs: [1, 0.75] };
    expect(estimateText(score, eloEstimate(score))).toBe("4 games, +3 =1 -0: delta +338.0 Elo (95%: +148.7 to +inf)");
    expect(eloText(-12.345)).toBe("-12.3");
    expect(eloText(-Infinity)).toBe("-inf");
  });
});

describe("the decision table", () => {
  test.each([
    [0, "keep"],
    [30, "keep"],
    [-30, "keep"],
    [30.01, "extend"],
    [-69.99, "extend"],
    [70, "reset"],
    [-70, "reset"],
    [Infinity, "reset"],
    [-Infinity, "reset"],
  ])("after 400 games, a delta of %f Elo gives %s", (delta, decision) => {
    expect(firstDecision(delta)).toBe(decision);
  });

  test.each([
    [49.99, "keep"],
    [-49.99, "keep"],
    [50, "reset"],
    [-50, "reset"],
  ])("after 1,200 games, a delta of %f Elo gives %s", (delta, decision) => {
    expect(extendedDecision(delta)).toBe(decision);
  });

  test.each([
    [400, 120, 200],
    [400, -120, 800],
    [10_000, 60, 7071],
    [400, Infinity, undefined],
  ])("re-sets %i nodes at a delta of %f Elo to a first guess of %s", (nodes, delta, guess) => {
    expect(firstGuessNodes(nodes, delta)).toBe(guess);
  });

  test.each([
    [
      "club" as const,
      400,
      120,
      "club: RE-SET 400 nodes. First guess: 200 nodes. " +
        "Confirm it with another drift run, and with Club's floor in the depth check.",
    ],
    [
      "strongClub" as const,
      10_000,
      -240,
      "strongClub: RE-SET 10000 nodes. First guess: 40000 nodes. Confirm it with another drift run.",
    ],
    [
      "strongClub" as const,
      10_000,
      Infinity,
      "strongClub: RE-SET 10000 nodes. Delta is infinite, so there is no first guess. " +
        "Confirm it with another drift run.",
    ],
  ])("re-setting %s at %i nodes and a delta of %f Elo names its own confirmations", (level, nodes, delta, text) => {
    expect(resetText(level, nodes, delta)).toBe(text);
  });
});

describe("the book", () => {
  test.each([
    ["book.pgn", "pgn"],
    ["C:/books/Book.EPD", "epd"],
    ["book.txt", undefined],
  ])("takes the format of %s from its name: %s", (path, format) => {
    expect(bookFormat(path)).toBe(format);
  });

  test("counts a PGN's games by their results, not by their headers", () => {
    const pgn = '[Event "?"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 *\n\n[Result "1/2-1/2"]\n\n1. d4 d5\n2. c4 1/2-1/2\n\n1. c4 0-1\r\n';
    expect(bookOpenings(pgn, "pgn")).toBe(3);
  });

  test("counts an EPD's non-empty lines", () => {
    expect(bookOpenings("a b c d\n\nb c d e\r\n", "epd")).toBe(2);
  });
});

describe("fastchessArgs", () => {
  test("plays both builds at their own node limits, both colours of each opening in order, one game at a time", () => {
    const args = fastchessArgs({
      candidate: { kind: "stone", path: "C:/w/new.exe", nodes: 500 },
      reference: { kind: "stone", path: "C:/w/base.exe", nodes: 400 },
      book: "C:/b/book.pgn",
      format: "pgn",
      start: 201,
      pairs: 400,
      dir: "C:/out/club/extension",
    });
    expect(args.join(" ")).toBe(
      "-engine cmd=C:/w/new.exe name=new nodes=500 option.Hash=16 " +
        "-engine cmd=C:/w/base.exe name=base nodes=400 option.Hash=16 " +
        "-each proto=uci -openings file=C:/b/book.pgn format=pgn order=sequential start=201 " +
        "-rounds 400 -repeat -concurrency 1 -events file=C:/out/club/extension/events.ndjson " +
        "-pgnout file=C:/out/club/extension/games.pgn append=false",
    );
  });

  test("starts a level engine through node in the site's checkout, on a clock it ignores, with no Hash", () => {
    const args = fastchessArgs({
      candidate: {
        kind: "level",
        node: "C:/n/node.exe",
        checkout: "C:/site",
        args: ["engine.mjs", "--level", "casual", "--shares", "1:0.25,3:0.75"],
      },
      reference: { kind: "stone", path: "C:/w/base.exe", nodes: 400 },
      book: "C:/b/book.epd",
      format: "epd",
      start: 1,
      pairs: 200,
      dir: "C:/out/casual/0.25",
    });
    expect(args.slice(0, 11)).toEqual([
      "-engine",
      "cmd=C:/n/node.exe",
      "name=new",
      "dir=C:/site",
      "args=engine.mjs --level casual --shares 1:0.25,3:0.75",
      "tc=60+1",
      "-engine",
      "cmd=C:/w/base.exe",
      "name=base",
      "nodes=400",
      "option.Hash=16",
    ]);
  });
});
