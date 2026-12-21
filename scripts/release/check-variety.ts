import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { parseJson } from "@/lichess/json";
import { parseOpeningTable, type OpeningTable } from "@/play/opening-table";

import { openingTableFile } from "./opening-table-builder";
import { formatGateRows, gateFailures, gateRows, structuralFailures } from "./opening-table-validator";
import { absolutePath, invocationDir } from "./releases";
import { startStockfish } from "./stockfish";
import { defaultStockfishNodes, stockfishScores } from "./stockfish-loss";

const usage = "usage: npm run check:variety -- [--nodes <N>] [--smoke] <stockfish>";

const exitCodes = { pass: 0, fail: 1, invalid: 2 } as const;

const smokeStockfishNodes = 20_000;

const nodesPattern = /^[1-9]\d*$/;

type Options = { readonly stockfish: string; readonly nodes: number; readonly smoke: boolean };

async function readTable(): Promise<OpeningTable> {
  const parsed = parseOpeningTable(parseJson(await readFile(openingTableFile, "utf8")));
  if (parsed.kind === "error") {
    throw new Error(`${openingTableFile}${parsed.key === undefined ? "" : ` at ${parsed.key}`}: ${parsed.problem}`);
  }
  return parsed.table;
}

async function checkGates(table: OpeningTable, options: Options) {
  const stockfish = await startStockfish(options.stockfish);
  try {
    return await gateRows(stockfishScores(stockfish), table, options.nodes);
  } finally {
    await stockfish.close();
  }
}

async function check(options: Options): Promise<number> {
  const table = await readTable();
  const started = Date.now();
  const rows = await checkGates(table, options);
  console.log(formatGateRows(rows));
  console.log(`${rows.length} table moves checked in ${Math.round((Date.now() - started) / 1000)} s`);
  if (options.smoke) {
    console.log("SMOKE: a test of the setup at low nodes, not a decision");
    return exitCodes.pass;
  }
  const failures = [...structuralFailures(table), ...gateFailures(rows)];
  failures.forEach((failure) => console.log(`FAIL: ${failure}`));
  if (failures.length > 0) {
    return exitCodes.fail;
  }
  console.log("PASS: every table move is within its level's gate, and the table is broad enough");
  return exitCodes.pass;
}

function stockfishNodes(nodes: string | undefined, smoke: boolean): number | undefined {
  if (smoke) {
    return nodes === undefined ? smokeStockfishNodes : undefined;
  }
  if (nodes === undefined) {
    return defaultStockfishNodes;
  }
  const value = Number(nodes);
  return nodesPattern.test(nodes) && value >= defaultStockfishNodes ? value : undefined;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    options: { nodes: { type: "string" }, smoke: { type: "boolean", default: false } },
    allowPositionals: true,
  });
  const [stockfish, ...extra] = positionals;
  const nodes = stockfishNodes(values.nodes, values.smoke);
  if (stockfish === undefined || extra.length > 0 || nodes === undefined) {
    console.error(`${usage}\n--nodes is at least ${defaultStockfishNodes}, and --smoke takes no --nodes`);
    return exitCodes.invalid;
  }
  return check({ stockfish: absolutePath(stockfish, invocationDir()), nodes, smoke: values.smoke });
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`check-variety: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = exitCodes.invalid;
  },
);
