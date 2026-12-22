import { Chess } from "chessops/chess";
import { describe, expect, test } from "vitest";

import { downloadFromPlay, playContent } from "@/content/play";
import { site } from "@/content/site";
import { levelOrder } from "@/play/levels";
import { openingPositions, tableCandidates } from "@/play/opening-variety";

const strengthText = playContent.setup.strength.body
  .map((part) => (typeof part === "string" ? part : "label" in part ? part.label : part.code))
  .join("");

describe("the strength note on /play", () => {
  test("says only where to face Stone at full speed", () => {
    expect(strengthText).toBe(
      "To face Stone at full speed, download the latest release or challenge StoneChessGo on Lichess.",
    );
  });

  test("links to the home page's download section, not an anchor on /play", () => {
    expect(downloadFromPlay.href).toBe(`/${site.links.download.href}`);
  });
});

describe("the level labels on /play", () => {
  test("name every level, weakest first", () => {
    expect(Object.values(playContent.setup.levels).map((level) => level.label)).toEqual([
      "Beginner",
      "Casual",
      "Club",
      "Strong club",
      "Full strength in your browser",
    ]);
  });

  test.each([
    ["beginner", "leaves pieces hanging"],
    ["casual", "misses short tactics"],
    ["club", undefined],
    ["strongClub", undefined],
  ] as const)("describe how %s plays: %s", (level, note) => {
    expect(playContent.setup.levels[level].note).toBe(note);
  });
});

describe("the intro on /play", () => {
  test("says Stone's first move from the starting position is picked from a short list", () => {
    expect(playContent.intro).toContain(
      "From the starting position, Stone's first move is picked at random from a short list, so games vary.",
    );
  });

  test.each(levelOrder)("is true at %s: the shipped table offers more than one first move", (level) => {
    expect(tableCandidates(openingPositions, Chess.default(), level).length).toBeGreaterThan(1);
  });
});
