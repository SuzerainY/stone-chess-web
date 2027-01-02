import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { parseSan } from "chessops/san";
import { isNormal } from "chessops/types";
import { describe, expect, test } from "vitest";

import { playContent } from "@/content/play";
import { stoneVersion } from "@/engine/pin";
import { importText } from "@/game/import";
import { nodesAlong, playFirst } from "@/game/tree";

import {
  answerDrawOffer,
  flag,
  isStoneTurn,
  lineOf,
  newGame,
  playPlayerMove,
  playStoneMove,
  resign,
  takeBack,
  type PlayGame,
  type PlaySettings,
} from "./game";
import { lichessAnalysisUrl, pgnDate, pgnEvent, playPgn } from "./play-pgn";

const copy = playContent.pgn;
const stoneBlack: PlaySettings = { stoneColor: "black", level: "club", control: "5+3" };
const lichessPathLimit = 5000;
const playedAt = Date.UTC(2026, 11, 18, 9, 30);

function moves(game: PlayGame, sans: readonly string[]): PlayGame {
  return sans.reduce((current, san) => {
    const line = lineOf(current);
    const move = parseSan(line.current, san);
    if (move === undefined || !isNormal(move)) {
      throw new Error(`illegal test move ${san}`);
    }
    return isStoneTurn(current, line)
      ? playStoneMove(current, move, playedAt)
      : playPlayerMove(current, move, playedAt);
  }, game);
}

describe("playPgn", () => {
  test("names Stone's version in the browser, the level, the clock and the result", () => {
    const game = resign(newGame(stoneBlack, Chess.default(), playedAt), playedAt);
    expect(playPgn(game, "Club", copy)).toBe(
      [
        '[Event "Play Stone: Club"]',
        '[Site "https://stonechess.com/play"]',
        '[Date "2026.12.18"]',
        '[Round "-"]',
        '[White "Anonymous"]',
        `[Black "Stone ${stoneVersion} (browser)"]`,
        '[Result "0-1"]',
        '[TimeControl "300+3"]',
        '[Termination "Normal"]',
        "",
        "0-1",
        "",
      ].join("\n"),
    );
  });

  test.each([
    ["strongClub", "Strong club", "Play Stone: Strong club (820 nodes)"],
    ["full", "Full strength in your browser", "Play Stone: Full strength in your browser"],
  ] as const)("records the %s level's node limit, from the level table, in the event", (level, label, event) => {
    const game = newGame({ ...stoneBlack, level }, Chess.default(), playedAt);
    expect(playPgn(game, label, copy)).toContain(`[Event "${event}"]`);
  });

  test.each([
    ["beginner", "Play Stone: Beginner"],
    ["casual", "Play Stone: Casual"],
    ["club", "Play Stone: Club"],
  ] as const)("names the %s level in the event, with no node limit", (level, event) => {
    expect(pgnEvent(level, playContent.setup.levels[level].label, copy)).toBe(event);
  });

  test("adds SetUp and FEN for a game from a set-up position", () => {
    const start = Chess.fromSetup(parseFen("4k3/8/8/8/8/8/4P3/4K3 w - - 0 40").unwrap()).unwrap();
    const pgn = playPgn(newGame(stoneBlack, start, playedAt), "Club", copy);
    expect(pgn).toContain('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 40"]');
  });

  test("records a takeback as a variation", () => {
    const opened = moves(newGame(stoneBlack, Chess.default(), playedAt), ["e4", "e5"]);
    const replayed = moves(takeBack(opened, playedAt), ["d4"]);
    expect(playPgn(replayed, "Club", copy)).toContain("1. d4 ( { Taken back } 1. e4 e5 ) *");
  });
});

describe("a game that ends straight after a takeback", () => {
  const start = newGame(stoneBlack, Chess.default(), playedAt);
  const takenBack = takeBack(moves(start, ["e4", "e5", "Nf3", "Nc6"]), playedAt);
  const resigned = (game: PlayGame) => resign(game, playedAt);
  const movetext = (game: PlayGame) => playPgn(game, "Club", copy).split("\n\n")[1];
  const lichessMoves = (game: PlayGame) =>
    decodeURIComponent(lichessAnalysisUrl(game)).slice("https://lichess.org/analysis/pgn/".length);

  test.each([
    ["resignation", resigned(takenBack), "0-1"],
    ["an agreed draw", answerDrawOffer(takenBack, { kind: "mate", moves: 3 }, undefined, playedAt), "1/2-1/2"],
    ["the visitor's time running out", flag(takenBack, playedAt + 3_600_000), "0-1"],
  ])("ends at its final position by %s, with the moves taken back in a comment", (_, game, result) => {
    expect(game.end).toBeDefined();
    expect(movetext(game)).toBe(`1. e4 e5 { Taken back: 2. Nf3 Nc6 } ${result}\n`);
    expect(lichessMoves(game)).toBe("1._e4_e5_*");
  });

  test("names one line for two takebacks in a row", () => {
    const game = takeBack(moves(takenBack, ["Nf3", "Nc6", "Bb5", "a6"]), playedAt);
    expect(movetext(resigned(takeBack(game, playedAt)))).toBe(
      "1. e4 e5 { Taken back: 2. Nf3 Nc6 3. Bb5 a6 } 0-1\n",
    );
  });

  test("names every line taken back from the final position, the latest first", () => {
    const game = takeBack(moves(takenBack, ["Bc4", "Nf6"]), playedAt);
    expect(movetext(resigned(game))).toBe("1. e4 e5 { Taken back: 2. Bc4 Nf6; 2. Nf3 Nc6 } 0-1\n");
  });

  test("numbers Black's moves when the visitor takes back as Black", () => {
    const black = newGame({ ...stoneBlack, stoneColor: "white" }, Chess.default(), playedAt);
    const game = takeBack(moves(black, ["e4", "e5", "Nf3"]), playedAt);
    expect(movetext(resigned(game))).toBe("1. e4 { Taken back: 1... e5 2. Nf3 } 1-0\n");
  });

  test("leaves the visitor to move after a takeback while Stone thinks", () => {
    const game = takeBack(moves(start, ["e4", "e5", "Nf3"]), playedAt);
    expect(isStoneTurn(game, lineOf(game))).toBe(false);
    expect(movetext(resigned(game))).toBe("1. e4 e5 { Taken back: 2. Nf3 } 0-1\n");
  });

  test("has no moves when all were taken back", () => {
    const game = resigned(takeBack(moves(start, ["e4", "e5"]), playedAt));
    expect(movetext(game)).toBe("{ Taken back: 1. e4 e5 } 0-1\n");
    expect(lichessMoves(game)).toBe("*");
  });

  test("keeps its set-up position when all moves were taken back", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 40";
    const setUp = newGame(stoneBlack, Chess.fromSetup(parseFen(fen).unwrap()).unwrap(), playedAt);
    const game = resigned(takeBack(moves(setUp, ["e4", "Kd7"]), playedAt));
    expect(movetext(game)).toBe("{ Taken back: 40. e4 Kd7 } 0-1\n");
    expect(lichessMoves(game)).toBe(`[SetUp_"1"]\n[FEN_"${fen.replaceAll(" ", "_")}"]\n\n*`);
  });

  test("still shows an earlier takeback as a variation", () => {
    const replayed = moves(takenBack, ["Bc4", "Nf6", "d3", "d6"]);
    expect(movetext(resigned(takeBack(replayed, playedAt)))).toBe(
      "1. e4 e5 2. Bc4 ( { Taken back } 2. Nf3 Nc6 ) 2... Nf6 { Taken back: 3. d3 d6 } 0-1\n",
    );
  });

  test("is imported as the game alone, without the moves taken back", () => {
    const imported = importText(playPgn(resigned(takenBack), "Club", copy));
    if (imported.kind === "error") {
      throw new Error(imported.problem);
    }
    const { tree, playedPlies } = imported.game;
    expect(nodesAlong(tree, [0, 0, 0]).map((node) => node.san)).toEqual(["e4", "e5"]);
    expect(playedPlies).toBe(2);
  });

  test("is imported as a game without moves when all were taken back", () => {
    const pgn = playPgn(resigned(takeBack(moves(start, ["e4", "e5"]), playedAt)), "Club", copy);
    expect(importText(pgn)).toMatchObject({ kind: "ok", game: { playedPlies: 0, tree: { children: [] } } });
  });
});

describe("pgnDate", () => {
  test("dates the game in UTC", () => {
    expect(pgnDate(Date.UTC(2027, 0, 5, 23, 59))).toBe("2027.01.05");
  });
});

describe("lichessAnalysisUrl", () => {
  test("puts the main line in the path, with underscores for spaces as Lichess reads them", () => {
    const game = moves(newGame(stoneBlack, Chess.default(), playedAt), ["e4", "e5", "Nf3"]);
    expect(lichessAnalysisUrl(game)).toBe("https://lichess.org/analysis/pgn/1._e4_e5_2._Nf3_*");
  });

  test("keeps a 300-ply game inside the 5000 characters Lichess reads", () => {
    const shuffle = ["Nf3", "Nf6", "Ng1", "Ng8"];
    const start = Chess.default();
    const longTree = Array.from({ length: 300 }, (_, ply) => shuffle[ply % 4] ?? "Nf3").reduce(
      (state, san) => {
        const move = parseSan(state.position, san);
        if (move === undefined || !isNormal(move)) {
          throw new Error(`illegal test move ${san}`);
        }
        state.position.play(move);
        return { ...playFirst(state.tree, state.path, move, `${san}+`), position: state.position };
      },
      { tree: newGame(stoneBlack, start, 0).tree, path: [] as readonly number[], position: start.clone() },
    );
    const game = { ...newGame(stoneBlack, start, 0), tree: longTree.tree, path: longTree.path };
    const path = lichessAnalysisUrl(game).slice("https://lichess.org/analysis/pgn/".length);
    expect(path.length).toBeLessThan(lichessPathLimit);
  });
});
