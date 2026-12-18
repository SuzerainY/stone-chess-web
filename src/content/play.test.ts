import { describe, expect, test } from "vitest";

import { downloadFromPlay, playContent } from "@/content/play";
import { site } from "@/content/site";
import { levelStrengths } from "@/play/levels";
import { varietyFor } from "@/play/opening-variety";

const strengthText = playContent.setup.strength.body
  .map((part) => (typeof part === "string" ? part : "label" in part ? part.label : part.code))
  .join("");

describe("the strength note on /play", () => {
  test("links to the home page's download section, not an anchor on /play", () => {
    expect(downloadFromPlay.href).toBe(`/${site.links.download.href}`);
  });

  test("names as many varied opening moves as Club and Strong club vary plies of their own", () => {
    const stoneMovesVaried = [levelStrengths.club, levelStrengths.strongClub].map((s) => varietyFor(s).plies / 2);
    expect(stoneMovesVaried).toEqual([4, 4]);
    expect(strengthText).toContain("varies its first four moves");
  });

  test("states the hash sizes and Unlimited's thinking time from the engine settings", () => {
    expect(strengthText).toContain("a 64 MB hash (16 MB on phones)");
    expect(strengthText).toContain("thinks 3 seconds a move");
  });
});
