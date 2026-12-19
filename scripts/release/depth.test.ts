import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import {
  baselineDifferences,
  completedDepth,
  depthProblem,
  depthsByPhase,
  depthVerdict,
  formatDepthRows,
  formatDepthSummary,
  lowerMedian,
  measureDepths,
  parseDepthRows,
  type DepthRow,
  type PhaseDepths,
} from "./depth";
import { parsePositionLine, type Phase, type SetPosition } from "./positions";
import { startUci } from "./stone-process";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));

function setPosition(source: string): SetPosition {
  const parsed = parsePositionLine(1, source);
  if (parsed.kind !== "ok") {
    throw new Error(`test position ${source}: ${parsed.problem}`);
  }
  return parsed.position;
}

function row(phase: Phase, nodes: number, position: string, depth: number | "mate"): DepthRow {
  return { nodes, phase, position, result: depth === "mate" ? { kind: "mate" } : { kind: "depth", depth } };
}

describe("completedDepth", () => {
  test("is the depth of the last scored info line", () => {
    const info = [
      "info depth 1 score cp 24 nodes 52 nps 52000 time 0 pv b1c3",
      "info depth 2 score cp 10 nodes 289 nps 289000 time 0 pv b1c3 g8f6",
      "info string not a depth",
    ];
    expect(completedDepth(info)).toEqual({ kind: "depth", depth: 2 });
  });

  test("is a mate when the last scored line is a mate", () => {
    expect(completedDepth(["info depth 4 score cp 300 nodes 1", "info depth 5 score mate -3 nodes 9"])).toEqual({
      kind: "mate",
    });
  });

  test("is undefined when no depth completed", () => {
    expect(completedDepth(["info string hello"])).toBeUndefined();
  });
});

describe("depthProblem", () => {
  test.each([
    ["a quiet middlegame", "middlegame startpos moves e2e4 e7e5 g1f3 b8c6", undefined],
    ["the side to move in check", "opening startpos moves e2e4 d7d5 f1b5", "check"],
    ["five legal moves", "ending fen 7k/p7/8/8/8/8/7P/K7 w - - 0 60", "fewMoves"],
  ])("finds %s: %s", (_case, source, problem) => {
    expect(depthProblem(setPosition(source).position)).toBe(problem);
  });

  test("accepts six legal moves, the fewest allowed", () => {
    expect(depthProblem(setPosition("ending fen 7k/p7/8/8/8/4P3/7P/K7 w - - 0 60").position)).toBeUndefined();
  });
});

describe("the baseline file", () => {
  const rows = [row("opening", 400, "fen a moves", 3), row("ending", 10_000, "fen b moves e2e4", "mate")];

  test("reads back exactly what it writes, with LF or CRLF endings", () => {
    const text = formatDepthRows(rows);
    expect(text).toBe("nodes\tdepth\tphase\tposition\n400\t3\topening\tfen a moves\n10000\tmate\tending\tfen b moves e2e4\n");
    expect(parseDepthRows(text)).toEqual(rows);
    expect(parseDepthRows(text.replaceAll("\n", "\r\n"))).toEqual(rows);
  });

  test.each([
    ["no header", "400\t3\topening\tfen a\n"],
    ["no final newline", "nodes\tdepth\tphase\tposition\n400\t3\topening\tfen a"],
    ["an unknown phase", "nodes\tdepth\tphase\tposition\n400\t3\tendgame\tfen a\n"],
    ["a depth of 0", "nodes\tdepth\tphase\tposition\n400\t0\topening\tfen a\n"],
    ["an extra column", "nodes\tdepth\tphase\tposition\n400\t3\topening\tfen a\tmore\n"],
    ["a blank line", "nodes\tdepth\tphase\tposition\n\n"],
  ])("refuses a file with %s", (_case, text) => {
    expect(typeof parseDepthRows(text)).toBe("string");
  });

  test("lists every position and limit whose result differs, is missing or is new", () => {
    const measured = [row("opening", 400, "fen a moves", 4), row("ending", 400, "fen c moves", 2)];
    expect(baselineDifferences(rows, measured)).toEqual([
      "400 nodes, fen a moves: baseline 3, measured 4",
      "10000 nodes, fen b moves e2e4: baseline mate, measured nothing",
      "400 nodes, fen c moves: baseline nothing, measured 2",
    ]);
    expect(baselineDifferences(rows, rows)).toEqual([]);
  });
});

describe("depthsByPhase", () => {
  test.each([
    [[], undefined],
    [[5], 5],
    [[3, 1, 2], 2],
    [[4, 1, 3, 2], 2],
  ])("takes the lower median of %o: %s", (values, median) => {
    expect(lowerMedian(values)).toBe(median);
  });

  test("drops a position from both builds when either finds a mate, per node limit", () => {
    const reference = [
      row("middlegame", 400, "a", 2),
      row("middlegame", 400, "b", 3),
      row("middlegame", 400, "c", "mate"),
      row("middlegame", 10_000, "a", 7),
    ];
    const candidate = [
      row("middlegame", 400, "a", 1),
      row("middlegame", 400, "b", "mate"),
      row("middlegame", 400, "c", 4),
      row("middlegame", 10_000, "a", 8),
    ];
    const summary = depthsByPhase(reference, candidate);
    expect(summary.filter((entry) => entry.phase === "middlegame")).toEqual([
      { phase: "middlegame", nodes: 400, positions: 1, mates: 2, reference: 2, candidate: 1 },
      { phase: "middlegame", nodes: 10_000, positions: 1, mates: 0, reference: 7, candidate: 8 },
    ]);
    expect(summary.map((entry) => `${entry.phase} ${entry.nodes}`)).toEqual([
      "opening 400",
      "opening 10000",
      "middlegame 400",
      "middlegame 10000",
      "ending 400",
      "ending 10000",
    ]);
  });
});

describe("depthVerdict", () => {
  function club(candidate: number | undefined): readonly PhaseDepths[] {
    return [
      { phase: "opening", nodes: 400, positions: 30, mates: 0, reference: 1, candidate: 1 },
      { phase: "middlegame", nodes: 400, positions: 30, mates: 0, reference: 2, candidate },
    ];
  }

  test.each([
    [3, true],
    [2, true],
    [1, false],
    [undefined, false],
  ])("with a median middlegame depth of %s at 400 nodes, passes: %s", (depth, pass) => {
    expect(depthVerdict(club(depth)).pass).toBe(pass);
  });

  test("prints the summary as a table with both tags", () => {
    expect(formatDepthSummary(club(1), "v0.3.0", "v1.0.0")).toBe(
      "phase\tnodes\tpositions\tmates dropped\tv0.3.0\tv1.0.0\nopening\t400\t30\t0\t1\t1\nmiddlegame\t400\t30\t0\t2\t1",
    );
    expect(formatDepthSummary(club(undefined), "a", "b").split("\n").at(-1)).toBe("middlegame\t400\t30\t0\t2\t-");
  });
});

describe("measureDepths", () => {
  test("searches every position at 400 and 10,000 nodes from a new game, keeping each completed depth", async () => {
    const engine = await startUci(process.execPath, [fakeEngine, JSON.stringify({ mateWhen: "e7e5" })]);
    const positions = [
      setPosition("opening startpos moves e2e4 e7e5"),
      setPosition("ending fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40"),
    ];
    const rows = await measureDepths(engine, positions);
    await engine.close();
    expect(rows.map((entry) => [entry.phase, entry.nodes, entry.result])).toEqual([
      ["opening", 400, { kind: "mate" }],
      ["opening", 10_000, { kind: "mate" }],
      ["ending", 400, { kind: "depth", depth: 2 }],
      ["ending", 10_000, { kind: "depth", depth: 4 }],
    ]);
    expect(rows[2]?.position).toBe("fen 6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 40 moves");
  });
});
