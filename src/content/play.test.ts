import { describe, expect, test } from "vitest";

import { downloadFromPlay, playContent } from "@/content/play";
import { site } from "@/content/site";
import { stoneVersion } from "@/engine/pin";
import { tableWindowCp } from "@/play/opening-table";

const strengthText = playContent.setup.strength.body
  .map((part) => (typeof part === "string" ? part : "label" in part ? part.label : part.code))
  .join("");

describe("the strength note on /play", () => {
  test("opens with Murphy's sentence on where Stone plays at full speed", () => {
    expect(strengthText).toContain(
      "To face Stone at full speed, download the latest release or challenge StoneChessGo on Lichess. ",
    );
  });

  test("links to the home page's download section, not an anchor on /play", () => {
    expect(downloadFromPlay.href).toBe(`/${site.links.download.href}`);
  });

  test("states Murphy's sentence on the first move, with the table's windows in pawns", () => {
    expect(strengthText).toContain(
      "Every level picks its first move at random from a short list that Stone proposes and Stockfish vets: " +
        "within 0.15 pawns of Stockfish's best move for Full strength, " +
        "and within 0.4 pawns for Club and Strong club, " +
        "which costs a little strength. After that, each level plays its own moves.",
    );
    expect(strengthText).toContain(
      `The browser runs ${stoneVersion}, the same release as the download, ` +
        "and, after its first move, plays the same moves as the download would " +
        "with the same settings and the same amount of search.",
    );
    const pawns = [tableWindowCp.full, tableWindowCp.club, tableWindowCp.strongClub].map((cp) => cp / 100);
    expect(pawns).toEqual([0.15, 0.4, 0.4]);
  });

  test("states the hash sizes and Unlimited's thinking time from the engine settings", () => {
    expect(strengthText).toContain("a 64 MB hash (16 MB on phones)");
    expect(strengthText).toContain("thinks 3 seconds a move");
  });
});
