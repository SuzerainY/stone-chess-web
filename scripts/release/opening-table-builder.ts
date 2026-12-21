import { fileURLToPath } from "node:url";

import { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";
import { makeUci, opposite } from "chessops/util";

import { whiteView } from "@/engine/score";
import { positionCommand } from "@/engine/uci";
import { legalMoves } from "@/game/moves";
import { extend, repetitionKey } from "@/game/rules";
import { endedCp, searchedCp } from "@/play/horizon";
import { levelOrder } from "@/play/levels";
import {
  tableWindowCp,
  widestWindowCp,
  type OpeningTable,
  type TableMove,
  type TableSource,
} from "@/play/opening-table";

import { gameAfter, type SetGame } from "./positions";
import type { Release } from "./releases";
import { judgeMove, lossText, scoreText, type JudgedMove, type StockfishScores } from "./stockfish-loss";
import { finalScore, type UciEngine } from "./stone-process";

export type RankedMove = { readonly move: NormalMove; readonly cp: number };

export type Proposal = { readonly rank: number; readonly stoneCp: number; readonly judged: JudgedMove };

export type BuiltNode = { readonly game: SetGame; readonly proposals: readonly Proposal[] };

export type BuildNodes = { readonly stone: number; readonly stockfish: number };

export const openingTableFile = fileURLToPath(new URL("../../src/play/opening-table.json", import.meta.url));

export function auditFile(release: Release): string {
  return fileURLToPath(new URL(`./data/opening-table-${release.tag}.tsv`, import.meta.url));
}

export const proposingRelease: Release = { tag: "v0.4.0", benchNodes: 2_964_556 };

export const stoneProposalNodes = 1_000_000;

export const proposalCount = 5;

export const tableWindows: readonly number[] = [...new Set(levelOrder.map((level) => tableWindowCp[level]))];

export function tableGames(): readonly SetGame[] {
  const start = Chess.default();
  return [gameAfter(start, []), ...legalMoves(start).map((move) => gameAfter(start, [move]))];
}

export function pathText(path: readonly NormalMove[]): string {
  return path.length === 0 ? "startpos" : path.map(makeUci).join(" ");
}

async function searchedMoveCp(stone: UciEngine, game: SetGame, move: NormalMove, nodes: number): Promise<number> {
  await stone.newGame();
  const search = await stone.search(positionCommand(game.fen, [...game.moves, move]), `go nodes ${nodes}`);
  const score = finalScore(search.info);
  if (score === undefined) {
    throw new Error(`${stone.name} gave no exact score for ${makeUci(move)} after ${pathText(game.moves)}`);
  }
  const mover = game.line.current.turn;
  return searchedCp(whiteView(score, opposite(mover)), mover);
}

async function rootMoveCp(stone: UciEngine, game: SetGame, move: NormalMove, nodes: number): Promise<number> {
  return endedCp(extend(game.line, move), game.line.current.turn) ?? searchedMoveCp(stone, game, move, nodes);
}

export async function rankRootMoves(stone: UciEngine, game: SetGame, nodes: number): Promise<readonly RankedMove[]> {
  const ranked: RankedMove[] = [];
  for (const move of legalMoves(game.line.current)) {
    ranked.push({ move, cp: await rootMoveCp(stone, game, move, nodes) });
  }
  return ranked.toSorted((first, second) => second.cp - first.cp);
}

export async function buildNode(
  stone: UciEngine,
  score: StockfishScores,
  game: SetGame,
  nodes: BuildNodes,
): Promise<BuiltNode> {
  const ranked = (await rankRootMoves(stone, game, nodes.stone)).slice(0, proposalCount);
  const proposals: Proposal[] = [];
  for (const [index, candidate] of ranked.entries()) {
    const judged = await judgeMove(score, game, candidate.move, nodes.stockfish, tableWindows);
    proposals.push({ rank: index + 1, stoneCp: candidate.cp, judged });
  }
  return { game, proposals };
}

function isKept(proposal: Proposal): boolean {
  return proposal.judged.final.loss <= widestWindowCp;
}

function tableMove(proposal: Proposal): TableMove {
  const { move, final } = proposal.judged;
  return { move, loss: final.loss, stoneCp: proposal.stoneCp, nodes: final.nodes };
}

export function tableOf(built: readonly BuiltNode[], source: TableSource): OpeningTable {
  const positions = built.map((node) => {
    const moves = node.proposals.filter(isKept).map(tableMove);
    return [repetitionKey(node.game.line.current), { path: node.game.moves, moves }] as const;
  });
  return { source, positions: new Map(positions) };
}

function keptBy(loss: number): string {
  const levels = levelOrder.filter((level) => loss <= tableWindowCp[level]);
  return levels.length === 0 ? "vetoed" : levels.join(" ");
}

function auditRow(node: BuiltNode, proposal: Proposal): string {
  const { move, first, final } = proposal.judged;
  return [
    pathText(node.game.moves),
    proposal.rank,
    makeUci(move),
    proposal.stoneCp,
    lossText(first.loss),
    first.nodes,
    lossText(final.loss),
    final.nodes,
    scoreText(final.moveScore),
    scoreText(final.bestScore),
    keptBy(final.loss),
  ].join("\t");
}

export function formatAudit(built: readonly BuiltNode[]): string {
  const header = [
    "path",
    "rank",
    "move",
    "stone cp",
    "first loss",
    "first nodes",
    "loss",
    "nodes",
    "stockfish move",
    "stockfish best",
    "kept by",
  ].join("\t");
  const rows = built.flatMap((node) => node.proposals.map((proposal) => auditRow(node, proposal)));
  return [header, ...rows, ""].join("\n");
}
