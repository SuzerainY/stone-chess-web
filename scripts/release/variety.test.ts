import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Chess } from "chessops/chess";
import type { Color } from "chessops/types";
import { makeUci } from "chessops/util";
import { describe, expect, test } from "vitest";

import { legalMoves } from "@/game/moves";
import { lineOf, newGame, playPlayerMove, playStoneMove, type PlayGame } from "@/play/game";
import { horizonGo } from "@/play/horizon";
import { searchDepth } from "@/play/horizon-pick";
import { horizonStrengths, levelOrder, levelStrengths, type HorizonLevelId, type OfferedLevelId } from "@/play/levels";
import { nodeKey, tableMoves } from "@/play/opening-table";
import { openingPositions } from "@/play/opening-variety";
import { seededRandom } from "@/play/random";
import { chooseStoneMove, type StoneSearch } from "@/play/stone-move";

import { parseVariety, type VarietyLine } from "./variety";

const varietyText = readFileSync(fileURLToPath(new URL("./data/variety.txt", import.meta.url)), "utf8");

function horizonGos(level: HorizonLevelId): ReadonlySet<string> {
  return new Set(horizonStrengths[level].shares.map((share) => horizonGo(searchDepth(share.horizon))));
}

const levelGos: Readonly<Record<OfferedLevelId, ReadonlySet<string>>> = {
  beginner: horizonGos("beginner"),
  casual: horizonGos("casual"),
  club: new Set(["go movetime 3000 nodes 260"]),
  strongClub: new Set(["go movetime 3000 nodes 4000"]),
  full: new Set(["go movetime 3000"]),
};

const tableDraws = 100;

const searchDraws = 5;

const stoneFirstMovePlies = 2;

function varietyLines(): readonly VarietyLine[] {
  const parsed = parseVariety(varietyText);
  if (parsed.kind !== "ok") {
    throw new Error(`variety.txt line ${parsed.line}: ${parsed.problem}`);
  }
  return parsed.lines;
}

function gameAt(line: VarietyLine, level: OfferedLevelId): PlayGame {
  const stoneColor = line.game.line.current.turn;
  const start = newGame({ stoneColor, level, control: "unlimited" }, Chess.default(), 0);
  return line.game.moves.reduce((game, move) => {
    const play = lineOf(game).current.turn === stoneColor ? playStoneMove : playPlayerMove;
    return play(game, move, 0);
  }, start);
}

type Picks = {
  readonly moves: ReadonlySet<string>;
  readonly gos: ReadonlySet<string>;
  readonly own: string;
  readonly legal: ReadonlySet<string>;
};

async function picksOf(game: PlayGame, draws: number): Promise<Picks> {
  const legal = legalMoves(lineOf(game).current);
  const own = legal.at(-1);
  const moves = new Set<string>();
  const gos = new Set<string>();
  const search: StoneSearch = (request) => {
    gos.add(request.go);
    return Promise.resolve(
      own === undefined ? { kind: "failed" } : { kind: "move", move: own, score: { kind: "cp", cp: 0 } },
    );
  };
  for (let seed = 0; seed < draws; seed += 1) {
    const choice = await chooseStoneMove(game, openingPositions, search, seededRandom(seed), 0);
    moves.add(choice.kind === "move" ? makeUci(choice.move) : choice.kind);
  }
  return { moves, gos, own: own === undefined ? "none" : makeUci(own), legal: new Set(legal.map(makeUci)) };
}

function ownMoves(level: OfferedLevelId, picked: Picks): ReadonlySet<string> {
  return levelStrengths[level].kind === "horizon" ? picked.legal : new Set([picked.own]);
}

function tableUcis(line: VarietyLine, level: OfferedLevelId): readonly string[] {
  const first = line.game.moves.length < stoneFirstMovePlies;
  const node = first ? openingPositions.get(nodeKey(line.game.moves)) : undefined;
  return node === undefined ? [] : tableMoves(node, level).map((entry) => makeUci(entry.move));
}

describe("/play's opening moves on Murphy's lines", () => {
  test("come from the table at Stone's first move, and are the level's own move everywhere else", async () => {
    const covered = new Set<string>();
    for (const line of varietyLines()) {
      for (const level of levelOrder) {
        const game = gameAt(line, level);
        const table = tableUcis(line, level);
        const picked = await picksOf(game, table.length > 0 ? tableDraws : searchDraws);
        const colour: Color = game.settings.stoneColor;
        const where = `line ${line.line} at ${level} (${line.note})`;
        if (table.length > 0) {
          expect([...picked.moves].sort(), where).toEqual([...table].sort());
          expect(picked.gos, where).toEqual(new Set());
        } else {
          expect([...picked.moves].filter((move) => !ownMoves(level, picked).has(move)), where).toEqual([]);
          expect(picked.gos, where).toEqual(levelGos[level]);
        }
        covered.add(`${level} ${colour} ${table.length > 0 ? "table" : "search"}`);
      }
    }
    expect([...covered].sort()).toEqual(
      levelOrder.flatMap((level) =>
        (["black", "white"] as const).flatMap((colour) => [`${level} ${colour} search`, `${level} ${colour} table`]),
      ).sort(),
    );
  });
});

describe("parseVariety", () => {
  test("reads the committed lines: 10 full and 24 club, each with Murphy's note, four of them traps", () => {
    const lines = varietyLines();
    expect(lines.filter((line) => line.group === "full")).toHaveLength(10);
    expect(lines.filter((line) => line.group === "club")).toHaveLength(24);
    expect(lines.filter((line) => line.note.startsWith("TRAP")).map((line) => line.note.split(":")[0])).toEqual([
      "TRAP Scholar",
      "TRAP Damiano",
      "TRAP Englund",
      "TRAP Fried Liver setup",
    ]);
  });

  test.each([
    ["# a note\nmiddle startpos\n", 2, "group"],
    ["full startpos\n", 1, "note"],
    ["# a note\nclub startpos moves e2e5\n", 2, "move"],
  ])("refuses %j at line %i: %s", (text, line, problem) => {
    expect(parseVariety(text)).toEqual({ kind: "error", line, problem });
  });

  test("gives each line the note just above it, and no note to a line after it", () => {
    expect(parseVariety("# first\nclub startpos\nclub startpos moves e2e4\n")).toEqual({
      kind: "error",
      line: 3,
      problem: "note",
    });
  });
});
