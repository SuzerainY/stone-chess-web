import { describe, expect, test } from "vitest";

import { horizonStrengths, levelStrengths } from "@/play/levels";

import { referenceNodeLimits } from "./drift";
import {
  confirmationShallow,
  ladderDecisionText,
  ladderExtensionPairs,
  ladderFirstPairs,
  releasePairings,
  releaseRunNames,
  releaseRuns,
  fitLadder,
  formatLadderPoints,
  ladderConfirmationProblem,
  ladderCrossed,
  ladderCrossing,
  ladderFitLines,
  ladderPoint,
  ladderPointText,
  ladderVerdict,
  levelEngineCommand,
  mixedPairings,
  ownSetting,
  mostShallow,
  pairingSpecs,
  parseLadderPoints,
  parseShallowList,
  reportOnlyText,
  shallowShares,
  sharesText,
  type LadderPoint,
} from "./ladder";
import { levelEngineArgs, parseShares } from "./level-uci";

function point(shallow: number, delta: number, error = 40, extra: Partial<LadderPoint> = {}): LadderPoint {
  return {
    pairing: "casual",
    shallow,
    firstOpening: 1,
    games: 400,
    wins: 60,
    draws: 30,
    losses: 310,
    delta,
    low: delta - error,
    high: delta + error,
    ...extra,
  };
}

const onTarget = (shallow: number) => -250 - 500 * (shallow - 0.35);

const bracket = [0.15, 0.35, 0.55].map((shallow) => point(shallow, onTarget(shallow)));

function line(points: readonly LadderPoint[]) {
  const fit = fitLadder(points);
  if (fit.kind === "none") {
    throw new Error(fit.reason);
  }
  return fit;
}

describe("the pairings", () => {
  test("put Club level with the anchor, Casual 250 below it, Beginner 250 below Casual, and report Beginner against the anchor", () => {
    expect(pairingSpecs).toEqual({
      club: { level: "club", opponent: "anchor", targetElo: 0, confirmWithinElo: 30, reportOnly: false },
      casual: { level: "casual", opponent: "anchor", targetElo: -250, confirmWithinElo: 50, reportOnly: false },
      beginner: { level: "beginner", opponent: "casual", targetElo: -250, confirmWithinElo: 50, reportOnly: false },
      beginnerAnchor: { level: "beginner", opponent: "anchor", targetElo: -500, confirmWithinElo: 50, reportOnly: true },
    });
  });

  test("anchor on v0.3.0's Club at its original 400 nodes", () => {
    expect(referenceNodeLimits.club).toBe(400);
  });
});

describe("shallowShares", () => {
  test.each([
    [0.35, [{ horizon: 0, share: 0.35 }, { horizon: 1, share: 0.65 }]],
    [0.05, [{ horizon: 0, share: 0.05 }, { horizon: 1, share: 0.95 }]],
  ] as const)("gives a glance at share %s and a one-move search the rest", (shallow, shares) => {
    expect(shallowShares(shallow)).toEqual(shares);
  });

  test.each([
    ["club", 0.06],
    ["casual", 0.2],
    ["beginner", 0.41],
  ] as const)("gives %s's committed shares at its confirmed share %s", (level, shallow) => {
    expect(shallowShares(shallow)).toEqual(horizonStrengths[level].shares);
  });

  test.each([
    [0, [{ horizon: 1, share: 1 }]],
    [1, [{ horizon: 0, share: 1 }]],
  ] as const)("drops a horizon with no share at %s", (shallow, shares) => {
    expect(shallowShares(shallow)).toEqual(shares);
  });

  test("gives shares the level engine accepts at every share it allows", () => {
    for (let step = 0; step <= mostShallow * 100; step++) {
      const shares = shallowShares(step / 100);
      expect(parseShares(sharesText(shares)), `at ${step / 100}`).toEqual(shares);
    }
  });
});

describe("parseShallowList", () => {
  test.each([
    ["0,1", [0, 1]],
    ["0.15,0.35,0.55", [0.15, 0.35, 0.55]],
    ["1.00", [1]],
  ] as const)("reads the list %s", (text, shallow) => {
    expect(parseShallowList(text)).toEqual(shallow);
  });

  test.each(["", "1.5", "-0.1", ".5", "0.35,", "0.125", "0.35,0.35"])("refuses the list %j", (text) => {
    expect(parseShallowList(text)).toBeUndefined();
  });
});

describe("levelEngineCommand", () => {
  test("runs the level engine through vite-node, with the shares when given", () => {
    expect(levelEngineCommand("casual", { kind: "shares", shares: shallowShares(0.25) }, "C:/w/stone.exe")).toEqual([
      "node_modules/vite-node/vite-node.mjs",
      "-c",
      "vitest.config.ts",
      "scripts/release/level-engine.ts",
      "--",
      "--level",
      "casual",
      "--shares",
      "0:0.25,1:0.75",
      "--stone",
      "C:/w/stone.exe",
    ]);
  });

  test("leaves the level's committed strength alone when given its own", () => {
    expect(levelEngineCommand("casual", ownSetting, "C:/w/stone.exe").slice(5)).toEqual([
      "--level",
      "casual",
      "--stone",
      "C:/w/stone.exe",
    ]);
  });

  test("plays a level at a node limit when given one", () => {
    expect(levelEngineCommand("strongClub", { kind: "nodes", nodes: 820 }, "C:/w/stone.exe").slice(5)).toEqual([
      "--level",
      "strongClub",
      "--nodes",
      "820",
      "--stone",
      "C:/w/stone.exe",
    ]);
  });

  test("gives the level engine arguments it accepts", () => {
    const settings = [ownSetting, { kind: "nodes", nodes: 820 }] as const;
    for (const setting of settings) {
      const args = levelEngineCommand("strongClub", setting, "stone.exe").slice(5);
      expect(levelEngineArgs(args)?.level).toBe("strongClub");
    }
    const shares = levelEngineCommand("casual", { kind: "shares", shares: shallowShares(0.2) }, "stone.exe");
    expect(levelEngineArgs(shares.slice(5))?.level).toBe("casual");
  });
});

describe("ladderPoint", () => {
  test("keeps the match's results and its Elo estimate", () => {
    const score = { wins: 1, draws: 1, losses: 2, pairs: [0.25, 0.5] };
    const made = ladderPoint({ pairing: "beginner", shallow: 0.15, firstOpening: 601 }, score);
    expect(made).toMatchObject({ pairing: "beginner", shallow: 0.15, firstOpening: 601, games: 4, wins: 1 });
    expect(made.delta).toBeCloseTo(400 * Math.log10(0.375 / 0.625), 9);
  });
});

describe("ladder points.tsv", () => {
  test("reads back exactly the points it wrote", () => {
    expect(parseLadderPoints(formatLadderPoints(bracket))).toEqual(bracket);
  });

  test("reads a file whose lines end in CRLF", () => {
    expect(parseLadderPoints(formatLadderPoints(bracket).replaceAll("\n", "\r\n"))).toEqual(bracket);
  });

  test.each([
    ["a drift header", "level\tnodes\n"],
    ["no points", formatLadderPoints([])],
    ["an unknown pairing", formatLadderPoints(bracket).replace("casual", "strongClub")],
    ["a point whose results miss its games", formatLadderPoints([point(0.35, -250, 40, { wins: 61 })])],
  ])("refuses %s", (_name, text) => {
    expect(typeof parseLadderPoints(text)).toBe("string");
  });

  test("refuses points from two pairings in one fit", () => {
    expect(mixedPairings([...bracket, point(0.15, -250, 40, { pairing: "beginner" })])).toContain("beginner");
    expect(mixedPairings(bracket)).toBeUndefined();
  });
});

describe("ladderCrossing", () => {
  test("is where the fitted delta reaches the target, with a 95% interval in shallow share", () => {
    const result = ladderCrossing(line(bracket), -250);
    if (result.kind === "none") {
      throw new Error(result.reason);
    }
    expect(result.shallow).toBeCloseTo(0.35, 9);
    expect(result.low).toBeLessThan(0.35);
    expect(result.high - result.shallow).toBeCloseTo(result.shallow - result.low, 9);
  });

  test("needs points at two shares or more", () => {
    expect(fitLadder([point(0.35, -250), point(0.35, -240)])).toEqual({
      kind: "none",
      reason: "a fit needs points at two shallow shares or more",
    });
  });

  test("gives none when a higher share does not play significantly weaker", () => {
    const flat = [point(0.15, -250, 80), point(0.55, -245, 80)];
    expect(ladderCrossing(line(flat), -250).kind).toBe("none");
  });

  test("gives none when the target lies outside the bracket", () => {
    const result = ladderCrossing(line(bracket), -400);
    expect(result.kind === "none" && result.reason).toContain("add a point beyond it");
  });

  test("prints the slope, the crossing and the share to confirm", () => {
    expect(ladderFitLines(bracket, -250)).toEqual([
      expect.stringMatching(/^fit: -500\.0 Elo a unit of share .*; delta -250\.0 at shallow share 0\.350 \(95%: /),
      "confirm at shallow share 0.35",
    ]);
    expect(ladderCrossed(bracket, -250)).toBe(true);
    expect(ladderCrossed(bracket, -400)).toBe(false);
  });
});

describe("confirmationShallow", () => {
  test.each([
    [0.337, 0.34],
    [0.0949, 0.09],
    [0.096, 0.1],
    [0.004, 0],
    [0.5, 0.5],
  ])("rounds %s to the nearest 0.01: %s", (shallow, rounded) => {
    expect(confirmationShallow(shallow)).toBe(rounded);
  });
});

describe("the confirmation", () => {
  const fitted = line(bracket).line;

  test("plays openings the bracket did not", () => {
    const unused = point(0.35, -250, 30, { firstOpening: 601, games: 800 });
    expect(ladderConfirmationProblem(bracket, [unused])).toBeUndefined();
    expect(ladderConfirmationProblem(bracket, [point(0.35, -250, 30, { firstOpening: 101 })])).toContain("openings");
    expect(ladderConfirmationProblem(bracket, [])).toContain("one point");
  });

  test("passes a delta within 50 Elo of the target whose interval holds the fit's prediction", () => {
    const verdict = ladderVerdict(fitted, point(0.35, -290, 45), pairingSpecs.casual);
    expect(verdict.pass).toBe(true);
    expect(verdict.reasons[0]).toContain("within 50 Elo of -250.0");
  });

  test("misses a delta beyond 50 Elo of the target even when the fit predicted it", () => {
    expect(ladderVerdict(fitted, point(0.47, onTarget(0.47), 30), pairingSpecs.casual).pass).toBe(false);
  });

  test("holds Club to 30 Elo of its target, where Casual and Beginner get 50", () => {
    const club = (delta: number) => ({ ...point(0.35, delta, 45), pairing: "club" as const });
    const clubFit = { ...fitted, deltaAtCentre: fitted.deltaAtCentre + 250 };
    expect(ladderVerdict(clubFit, club(-29), pairingSpecs.club).reasons[0]).toContain("within 30 Elo of +0.0");
    expect(ladderVerdict(clubFit, club(-31), pairingSpecs.club).reasons[0]).toContain("beyond 30 Elo of +0.0");
  });

  test("misses a delta near the target whose interval does not hold the fit's prediction", () => {
    expect(ladderVerdict(fitted, point(0.15, -230, 30), pairingSpecs.casual).pass).toBe(false);
  });
});

describe("Beginner against the anchor", () => {
  test.each([
    [-450, "inside"],
    [-600, "inside"],
    [-380, "outside"],
    [-640, "outside"],
  ])("reports a delta of %s as %s -600 to -400, and never fails", (delta, where) => {
    expect(reportOnlyText(point(0.15, delta, 60, { pairing: "beginnerAnchor" }), -500)).toContain(where);
  });

  test("names the pairing, share, openings, results and delta", () => {
    expect(ladderPointText(point(0.15, -480, 60, { pairing: "beginnerAnchor" }))).toBe(
      "beginnerAnchor at shallow share 0.15, openings 1 to 200: 400 games, +60 =30 -310: " +
        "delta -480.0 Elo (95%: -540.0 to -420.0)",
    );
  });
});

describe("the release drift check for the horizon levels", () => {
  test("plays Casual against the anchor and Beginner against Casual: 600 games, then 800 more when needed", () => {
    expect(releasePairings).toEqual(["casual", "beginner"]);
    expect([2 * ladderFirstPairs, 2 * ladderExtensionPairs]).toEqual([600, 800]);
  });

  test("keeps or re-sets a level by its distance from the target", () => {
    expect(ladderDecisionText("casual", "keep", -12)).toBe(
      "casual: KEEP casual's shares (delta is -12.0 Elo from the target of -250.0)",
    );
    expect(ladderDecisionText("beginner", "reset", 75)).toBe(
      "beginner: RE-SET beginner's shares (delta is +75.0 Elo from the target of -250.0). " +
        "Bracket its shallow share with --pairing beginner.",
    );
  });
});

describe("the release runs", () => {
  test("play Strong club at its node limit, then Club, Casual and Beginner through their pairings, each in its own folder", () => {
    expect(releaseRuns(levelStrengths)).toEqual({ levels: ["strongClub"], pairings: ["club", "casual", "beginner"] });
    expect(releaseRunNames(levelStrengths)).toEqual(["strongClub", "club", "casual", "beginner"]);
  });

  test("play Club at its node limit whenever it has one", () => {
    const limited = { ...levelStrengths, club: { kind: "nodeLimit", nodes: 260 } } as const;
    expect(releaseRuns(limited)).toEqual({ levels: ["club", "strongClub"], pairings: ["casual", "beginner"] });
  });
});
