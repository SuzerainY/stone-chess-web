import { describe, expect, test } from "vitest";

import { driftMode, type DriftOptions } from "./drift-options";

describe("driftMode", () => {
  test("is the release check with no options", () => {
    expect(driftMode({})).toEqual({ kind: "release" });
  });

  test("is the release smoke with --smoke alone", () => {
    expect(driftMode({ smoke: "5" })).toEqual({ kind: "smoke", pairs: 5 });
  });

  test("plays a bracket from opening 1 for 1,200 games by default", () => {
    expect(driftMode({ level: "club", nodes: "217,260,320" })).toEqual({
      kind: "bracket",
      bracket: { level: "club", nodes: [217, 260, 320], firstOpening: 1, pairs: 600 },
    });
  });

  test("plays a confirmation from its own first opening for its own games", () => {
    expect(driftMode({ level: "strongClub", nodes: "5800", start: "1601", games: "2000" })).toEqual({
      kind: "bracket",
      bracket: { level: "strongClub", nodes: [5800], firstOpening: 1601, pairs: 1000 },
    });
  });

  test("smokes a bracket with --smoke pairs a point", () => {
    expect(driftMode({ level: "club", nodes: "217,260", smoke: "10" })).toEqual({
      kind: "bracketSmoke",
      bracket: { level: "club", nodes: [217, 260], firstOpening: 1, pairs: 10 },
    });
  });

  test.each<[string, DriftOptions, string]>([
    ["a bad smoke", { smoke: "0" }, "--smoke takes a number of pairs"],
    ["no level", { nodes: "217" }, "--level takes club or strongClub"],
    ["an unknown level", { level: "full", nodes: "217" }, "--level takes club or strongClub"],
    ["no node limits", { level: "club" }, "--nodes takes distinct node limits"],
    ["a repeated node limit", { level: "club", nodes: "217,217" }, "--nodes takes distinct node limits"],
    ["opening 0", { level: "club", nodes: "217", start: "0" }, "--start takes the first opening's number"],
    ["fewer than 1,200 games", { level: "club", nodes: "217", games: "1198" }, "at least 1200"],
    ["an odd number of games", { level: "club", nodes: "217", games: "1201" }, "an even number of games"],
    ["games in a smoke", { level: "club", nodes: "217", smoke: "5", games: "1200" }, "takes no --games"],
    ["games without a level", { games: "1200" }, "--level takes club or strongClub"],
  ])("refuses %s", (_name, options, problem) => {
    const mode = driftMode(options);
    expect(mode.kind === "invalid" && mode.problem).toContain(problem);
  });
});

describe("driftMode for the horizon levels", () => {
  test("plays a ladder bracket from opening 1 for 400 games a point by default", () => {
    expect(driftMode({ pairing: "casual", shallow: "0.15,0.35,0.55" })).toEqual({
      kind: "ladder",
      ladder: { pairing: "casual", shallow: [0.15, 0.35, 0.55], firstOpening: 1, pairs: 200 },
    });
  });

  test("plays a screen or a confirmation as one point with its own games and openings", () => {
    expect(driftMode({ pairing: "beginner", shallow: "0.15", start: "601", games: "800" })).toEqual({
      kind: "ladder",
      ladder: { pairing: "beginner", shallow: [0.15], firstOpening: 601, pairs: 400 },
    });
  });

  test("smokes a ladder with --smoke pairs a point", () => {
    expect(driftMode({ pairing: "beginnerAnchor", shallow: "0.15", smoke: "10" })).toEqual({
      kind: "ladderSmoke",
      ladder: { pairing: "beginnerAnchor", shallow: [0.15], firstOpening: 1, pairs: 10 },
    });
  });

  test.each<[string, DriftOptions, string]>([
    ["no pairing", { shallow: "0.15" }, "--pairing takes casual, beginner, beginnerAnchor"],
    ["an unknown pairing", { pairing: "club", shallow: "0.15" }, "--pairing takes casual"],
    ["no shares", { pairing: "casual" }, "--shallow takes distinct shares for casual from 0 to 1"],
    ["a share beyond Beginner's half", { pairing: "beginner", shallow: "0.6" }, "for beginner from 0 to 0.5"],
    ["a share with three decimals", { pairing: "casual", shallow: "0.125" }, "--shallow takes"],
    ["a repeated share", { pairing: "casual", shallow: "0.35,0.35" }, "--shallow takes"],
    ["a node limit", { pairing: "casual", shallow: "0.35", nodes: "400" }, "takes no --level or --nodes"],
    ["a club level", { pairing: "casual", shallow: "0.35", level: "club" }, "takes no --level or --nodes"],
    ["fewer than 200 games", { pairing: "casual", shallow: "0.35", games: "198" }, "at least 200"],
    ["opening 0", { pairing: "casual", shallow: "0.35", start: "0" }, "--start takes the first opening's number"],
  ])("refuses %s", (_name, options, problem) => {
    const mode = driftMode(options);
    expect(mode.kind === "invalid" && mode.problem).toContain(problem);
  });
});
