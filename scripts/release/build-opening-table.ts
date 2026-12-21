import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { tableJson, tableMoves } from "@/play/opening-table";

import {
  auditFile,
  buildNode,
  formatAudit,
  openingTableFile,
  pathText,
  proposalCount,
  proposingRelease,
  stoneProposalNodes,
  tableGames,
  tableOf,
  type BuiltNode,
} from "./opening-table-builder";
import { structuralFailures } from "./opening-table-validator";
import { absolutePath, buildStone, invocationDir, startStone } from "./releases";
import { startStockfish } from "./stockfish";
import { defaultStockfishNodes, stockfishScores } from "./stockfish-loss";
import type { UciEngine } from "./stone-process";

const usage = "usage: npm run build:opening-table -- <work-dir> <stockfish>";

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

const nodes = { stone: stoneProposalNodes, stockfish: defaultStockfishNodes };

async function buildAll(stone: UciEngine, stockfish: UciEngine): Promise<readonly BuiltNode[]> {
  const score = stockfishScores(stockfish);
  const built: BuiltNode[] = [];
  for (const game of tableGames()) {
    const node = await buildNode(stone, score, game, nodes);
    console.log(`${pathText(game.moves)}: ${node.proposals.map((proposal) => proposal.judged.final.loss).join(" ")}`);
    built.push(node);
  }
  return built;
}

async function buildWith(workDir: string, stockfishPath: string) {
  const stone = await startStone(proposingRelease, await buildStone(proposingRelease, workDir));
  try {
    const stockfish = await startStockfish(stockfishPath);
    try {
      return { built: await buildAll(stone, stockfish), stockfishName: stockfish.name };
    } finally {
      await stockfish.close();
    }
  } finally {
    await stone.close();
  }
}

async function build(workDir: string, stockfishPath: string): Promise<number> {
  const started = Date.now();
  const { built, stockfishName } = await buildWith(workDir, stockfishPath);
  const table = tableOf(built, {
    stone: { ...proposingRelease, nodes: stoneProposalNodes, proposals: proposalCount },
    stockfish: { name: stockfishName, nodes: defaultStockfishNodes },
  });
  const audit = auditFile(proposingRelease);
  await writeFile(openingTableFile, tableJson(table));
  await writeFile(audit, formatAudit(built));
  const kept = [...table.positions.values()].reduce((sum, node) => sum + tableMoves(node, "club").length, 0);
  console.log(`${openingTableFile}: ${table.positions.size} nodes, ${kept} moves`);
  console.log(`every proposal: ${audit}, in ${Math.round((Date.now() - started) / 1000)} s`);
  const failures = structuralFailures(table);
  failures.forEach((failure) => console.log(`FAIL: ${failure}`));
  return failures.length === 0 ? exitCodes.pass : exitCodes.fail;
}

async function main(): Promise<number> {
  const { positionals } = parseArgs({ options: {}, allowPositionals: true });
  const [workDir, stockfish, ...extra] = positionals;
  if (workDir === undefined || stockfish === undefined || extra.length > 0) {
    console.error(usage);
    return exitCodes.invalid;
  }
  const base = invocationDir();
  return build(absolutePath(workDir, base), absolutePath(stockfish, base));
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`build-opening-table: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
