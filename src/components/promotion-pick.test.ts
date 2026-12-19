import { describe, expect, test } from "vitest";

import { boardMoveStep, noPick, picked, premoveCleared, premoveSet, type PromotionPick } from "./promotion-pick";

const premovePicking: PromotionPick = { kind: "picking", from: "e7", to: "e8", premove: true };
const normalPicking: PromotionPick = { kind: "picking", from: "e7", to: "e8", premove: false };
const heldKnight: PromotionPick = { kind: "held", from: "e7", to: "e8", role: "knight" };

describe("premoveSet", () => {
  test("opens the picker when the premove reaches the last rank", () => {
    expect(premoveSet("e7", "e8", true)).toEqual(premovePicking);
  });

  test("holds nothing for a premove that does not promote, replacing any held piece", () => {
    expect(premoveSet("g1", "f3", false)).toEqual(noPick);
  });
});

describe("premoveCleared", () => {
  test.each([
    ["the picker opened by the premove", premovePicking],
    ["the piece held for the premove", heldKnight],
  ])("drops %s", (_, pick) => {
    expect(premoveCleared(pick)).toEqual(noPick);
  });

  test("keeps the picker of a normal move", () => {
    expect(premoveCleared(normalPicking)).toEqual(normalPicking);
  });
});

describe("picked", () => {
  test("holds the piece chosen for a premove until it plays", () => {
    expect(picked(premovePicking, "knight")).toEqual(heldKnight);
  });

  test("closes the picker of a normal move, which the table then plays", () => {
    expect(picked(normalPicking, "rook")).toEqual(noPick);
  });
});

describe("boardMoveStep", () => {
  test("plays a move that does not promote at once", () => {
    expect(boardMoveStep(noPick, "g1", "f3", false)).toEqual({ kind: "play", role: undefined });
  });

  test("plays a premoved promotion as the piece held for it", () => {
    expect(boardMoveStep(heldKnight, "e7", "e8", true)).toEqual({ kind: "play", role: "knight" });
  });

  test.each([
    ["no piece was chosen", noPick],
    ["Stone moved while the premove's picker was still open", premovePicking],
    ["the held piece belongs to another pawn reaching the same square", { ...heldKnight, from: "d7" } as const],
    ["the held piece belongs to a capture from the same square", { ...heldKnight, to: "f8" } as const],
  ])("opens the picker for a normal move when %s", (_, pick) => {
    expect(boardMoveStep(pick, "e7", "e8", true)).toEqual({ kind: "pick", pick: normalPicking });
  });
});
