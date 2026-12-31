import type { Chess } from "chessops/chess";

import { legalMoves } from "@/game/moves";

import { isPhase, phases, searchPosition, type Phase, type SetPosition } from "./positions";
import type { UciEngine } from "./stone-process";

export type DepthResult = { readonly kind: "depth"; readonly depth: number } | { readonly kind: "mate" };

export type DepthRow = {
  readonly nodes: number;
  readonly phase: Phase;
  readonly position: string;
  readonly result: DepthResult;
};

export type DepthProblem = "check" | "fewMoves";

export type PhaseDepths = {
  readonly phase: Phase;
  readonly nodes: number;
  readonly positions: number;
  readonly mates: number;
  readonly reference: number | undefined;
  readonly candidate: number | undefined;
};

export type DepthVerdict = { readonly pass: boolean; readonly reason: string };

export const depthNodeLimits: readonly number[] = [400, 10_000];

export const fewestLegalMoves = 6;

export const clubFloorDepth = 2;

export const clubFloorPositions = 8;

const completedPattern = /^info depth (\d+) .*\bscore (cp|mate) -?\d+\b/;

const baselineHeader = "nodes\tdepth\tphase\tposition";

export function depthProblem(position: Chess): DepthProblem | undefined {
  if (position.isCheck()) {
    return "check";
  }
  return legalMoves(position).length < fewestLegalMoves ? "fewMoves" : undefined;
}

export function completedDepth(info: readonly string[]): DepthResult | undefined {
  const last = info.map((line) => completedPattern.exec(line)).findLast((match) => match !== null);
  if (last?.[1] === undefined) {
    return undefined;
  }
  return last[2] === "mate" ? { kind: "mate" } : { kind: "depth", depth: Number(last[1]) };
}

export function measuredLimits(clubNodes: number | undefined): readonly number[] {
  const club = clubNodes === undefined ? [] : [clubNodes];
  return [...new Set([...depthNodeLimits, ...club])].sort((a, b) => a - b);
}

export function baselineRows(rows: readonly DepthRow[]): readonly DepthRow[] {
  return rows.filter((row) => depthNodeLimits.includes(row.nodes));
}

export async function measureDepths(
  engine: UciEngine,
  positions: readonly SetPosition[],
  limits: readonly number[],
): Promise<readonly DepthRow[]> {
  const rows: DepthRow[] = [];
  for (const position of positions) {
    for (const nodes of limits) {
      await engine.newGame();
      const search = await engine.search(searchPosition(position), `go nodes ${nodes}`);
      const result = completedDepth(search.info);
      if (result === undefined) {
        throw new Error(`${engine.name} completed no depth on line ${position.line} at ${nodes} nodes`);
      }
      rows.push({ nodes, phase: position.phase, position: position.start, result });
    }
  }
  return rows;
}

function resultText(result: DepthResult): string {
  return result.kind === "mate" ? "mate" : String(result.depth);
}

function rowKey(row: Pick<DepthRow, "nodes" | "position">): string {
  return `${row.nodes}\t${row.position}`;
}

export function formatDepthRows(rows: readonly DepthRow[]): string {
  const lines = rows.map((row) => `${row.nodes}\t${resultText(row.result)}\t${row.phase}\t${row.position}`);
  return [baselineHeader, ...lines, ""].join("\n");
}

const rowPattern = /^([1-9]\d*)\t(mate|[1-9]\d*)\t(\w+)\t([^\t]+)$/;

function parsedRow(line: string): DepthRow | undefined {
  const [, nodes, result, phase, position] = rowPattern.exec(line) ?? [];
  if (nodes === undefined || result === undefined || !isPhase(phase) || position === undefined) {
    return undefined;
  }
  return {
    nodes: Number(nodes),
    phase,
    position,
    result: result === "mate" ? { kind: "mate" } : { kind: "depth", depth: Number(result) },
  };
}

export function parseDepthRows(text: string): readonly DepthRow[] | string {
  const [header, ...lines] = text.split(/\r?\n/);
  if (header !== baselineHeader || lines.at(-1) !== "") {
    return "the baseline must start with its header line and end with a newline";
  }
  const rows: DepthRow[] = [];
  for (const [index, line] of lines.slice(0, -1).entries()) {
    const row = parsedRow(line);
    if (row === undefined) {
      return `baseline line ${index + 2} is not "nodes, depth or mate, phase, position" separated by tabs`;
    }
    rows.push(row);
  }
  return rows;
}

function describedRow(row: DepthRow | undefined): string {
  return row === undefined ? "nothing" : resultText(row.result);
}

export function baselineDifferences(baseline: readonly DepthRow[], measured: readonly DepthRow[]): readonly string[] {
  const expected = new Map(baseline.map((row) => [rowKey(row), row]));
  const found = new Map(measured.map((row) => [rowKey(row), row]));
  const keys = [...new Set([...expected.keys(), ...found.keys()])];
  return keys
    .filter((key) => describedRow(expected.get(key)) !== describedRow(found.get(key)))
    .map(
      (key) =>
        `${key.replace("\t", " nodes, ")}: baseline ${describedRow(expected.get(key))}, measured ${describedRow(found.get(key))}`,
    );
}

export function lowerMedian(values: readonly number[]): number | undefined {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[(sorted.length - 1) >> 1];
}

function depthOf(row: DepthRow | undefined): number | undefined {
  return row?.result.kind === "depth" ? row.result.depth : undefined;
}

function phaseDepths(
  phase: Phase,
  nodes: number,
  reference: readonly DepthRow[],
  candidate: ReadonlyMap<string, DepthRow>,
): PhaseDepths {
  const pairs = reference
    .filter((row) => row.phase === phase && row.nodes === nodes)
    .map((row) => [depthOf(row), depthOf(candidate.get(rowKey(row)))] as const);
  const both = pairs.flatMap(([a, b]) => (a === undefined || b === undefined ? [] : [[a, b] as const]));
  return {
    phase,
    nodes,
    positions: both.length,
    mates: pairs.length - both.length,
    reference: lowerMedian(both.map(([a]) => a)),
    candidate: lowerMedian(both.map(([, b]) => b)),
  };
}

export function depthsByPhase(
  reference: readonly DepthRow[],
  candidate: readonly DepthRow[],
  limits: readonly number[],
): readonly PhaseDepths[] {
  const candidateRows = new Map(candidate.map((row) => [rowKey(row), row]));
  return phases.flatMap((phase) => limits.map((nodes) => phaseDepths(phase, nodes, reference, candidateRows)));
}

export const horizonClubVerdict: DepthVerdict = {
  pass: true,
  reason: "Club plays by the horizon picker, so its floor does not apply",
};

export function depthVerdict(candidate: readonly DepthRow[], clubNodes: number | undefined): DepthVerdict {
  if (clubNodes === undefined) {
    return horizonClubVerdict;
  }
  const middlegames = candidate.filter((row) => row.phase === "middlegame" && row.nodes === clubNodes);
  const deep = middlegames.filter((row) => (depthOf(row) ?? 0) >= clubFloorDepth).length;
  const measured = `${deep} of ${middlegames.length} middlegame positions complete depth ${clubFloorDepth} at Club's ${clubNodes} nodes`;
  return deep < clubFloorPositions
    ? { pass: false, reason: `${measured}, fewer than ${clubFloorPositions}: Club needs the horizon picker` }
    : { pass: true, reason: `${measured}, at least ${clubFloorPositions}` };
}

function cell(value: number | undefined): string {
  return value === undefined ? "-" : String(value);
}

export function formatDepthSummary(
  summary: readonly PhaseDepths[],
  referenceTag: string,
  candidateTag: string,
): string {
  const header = ["phase", "nodes", "positions", "mates dropped", referenceTag, candidateTag].join("\t");
  const lines = summary.map((row) =>
    [row.phase, row.nodes, row.positions, row.mates, cell(row.reference), cell(row.candidate)].join("\t"),
  );
  return [header, ...lines].join("\n");
}
