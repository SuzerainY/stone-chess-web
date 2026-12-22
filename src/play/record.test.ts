import { describe, expect, test } from "vitest";

import { decodeRecord, encodeRecord, gamesIn, outcomeFor, withOutcome, type PlayRecord } from "./record";

const empty: PlayRecord = {
  beginner: { win: 0, draw: 0, loss: 0 },
  casual: { win: 0, draw: 0, loss: 0 },
  club: { win: 0, draw: 0, loss: 0 },
  strongClub: { win: 0, draw: 0, loss: 0 },
  full: { win: 0, draw: 0, loss: 0 },
};

describe("the local record", () => {
  test("keeps the tallies of levels that are not offered", () => {
    const record = withOutcome(withOutcome(empty, "beginner", "win"), "casual", "draw");
    expect(decodeRecord(encodeRecord(record))).toEqual(record);
  });

  test("starts empty when the browser has stored nothing", () => {
    expect(decodeRecord(null)).toEqual(empty);
  });

  test("counts a result for its level only", () => {
    const record = withOutcome(withOutcome(empty, "club", "win"), "club", "loss");
    expect(record.club).toEqual({ win: 1, draw: 0, loss: 1 });
    expect(record.strongClub).toEqual(empty.strongClub);
    expect(gamesIn(record.club)).toBe(2);
  });

  test("reads back what it stored", () => {
    const record = withOutcome(withOutcome(empty, "full", "draw"), "strongClub", "win");
    expect(decodeRecord(encodeRecord(record))).toEqual(record);
  });

  test.each([
    "not json",
    "[]",
    '"club"',
    '{"club": 3}',
    '{"club": {"win": -2, "draw": 1.5, "loss": "4"}}',
  ])("treats a damaged entry as no games rather than failing: %s", (text) => {
    expect(decodeRecord(text)).toEqual(empty);
  });

  test("keeps the levels it can read and ignores ones it does not know", () => {
    expect(decodeRecord('{"club": {"win": 2, "draw": 1, "loss": 0}, "grandmaster": {"win": 9}}')).toEqual({
      ...empty,
      club: { win: 2, draw: 1, loss: 0 },
    });
  });
});

describe("outcomeFor", () => {
  test.each([
    ["white", "white", "win"],
    ["black", "white", "loss"],
    [undefined, "black", "draw"],
  ] as const)("scores a game won by %s, for the player of %s, as a %s", (winner, player, outcome) => {
    expect(outcomeFor(winner, player)).toBe(outcome);
  });
});
