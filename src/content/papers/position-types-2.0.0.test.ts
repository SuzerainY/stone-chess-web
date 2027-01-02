import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { paperProblems } from "@/archive/checks";
import { evidenceReader, evidenceRoot } from "@/archive/evidence";
import { allSections, pageIds } from "@/archive/paper";
import { layoutProblems } from "@/archive/type-sections";
import { PaperView } from "@/components/archive/paper-view";
import { papers } from "@/content/archive";

import { positionTypesPaper2, positionTypeTexts2 } from "./position-types-2.0.0";
import { countedIn2, fullSetPositions, typeCounts2 } from "./position-types-counts";
import { positionTypeExamples2 } from "./position-types-examples";
import { positionTypeLayout2 } from "./position-types-layout";
import { positionTypes2 } from "./position-types-list";

const registered = papers.some((paper) => paper.slug === positionTypesPaper2.slug);

const html = renderToStaticMarkup(createElement(PaperView, { paper: positionTypesPaper2, siteUrl: "https://stonechess.com", pdf: undefined }));

describe("the position types 2.0.0 paper", () => {
  test("passes every paper check against its evidence", () => {
    expect(paperProblems(positionTypesPaper2, evidenceReader(evidenceRoot(positionTypesPaper2.slug)))).toEqual([]);
  });

  test("lays out every type, with text only for types the list holds and boards it has", () => {
    expect(layoutProblems(positionTypes2, positionTypeExamples2, positionTypeLayout2, positionTypeTexts2)).toEqual([]);
  });

  test("shows all 54 boards", () => {
    expect(html.match(/<cg-board/g)).toHaveLength(54);
  });

  test("carries no editorial note in square brackets", () => {
    expect(JSON.stringify(allSections(positionTypesPaper2))).not.toMatch(/\[[A-Z][^\]]*\]/);
  });

  test("names whole files checked for pawns as files in the key", () => {
    expect(html).toContain("files checked for pawns");
    expect(html).not.toContain(":</span> no pawn on");
  });

  test("names whole files checked for own pawns as files in the key", () => {
    expect(html).toContain("files checked for own pawns");
    expect(html).not.toContain(":</span> no own pawn on");
  });

  test("is published as final, with no draft notice", () => {
    expect(html).not.toContain("preliminary results");
    expect(html).toContain("First published 2026-12-31");
  });

  test("has no References heading, since it cites no references", () => {
    expect(html).not.toContain(`id="${pageIds.references}"`);
  });

  test("labels each side of a proof with a capital", () => {
    expect(html).toContain(">White:</span>");
    expect(html).toContain(">Black:</span>");
    expect(html).not.toMatch(/>(white|black):<\/span>/);
  });

  test("carries the owner's title, with the list's version on its own line under it", () => {
    expect(positionTypesPaper2.title).toBe("Exploring structured rules for naming chess positions: a standard library by Stone Chess");
    expect(html).toContain(`${positionTypesPaper2.title}</h1><p class="mt-1 text-lg text-muted-foreground">Position types 2.0.0</p>`);
    expect(html).toContain("a standard library by Stone Chess (position types 2.0.0)}}");
    expect(html).toContain("note = {Revision 4, updated");
    expect(html).not.toContain("exact rules for naming");
  });

  test("prints where the newest edition is", () => {
    expect(html).toContain("Newest edition: https://stonechess.com/archive/position-types<");
  });

  test("says in what sense it is a standard library", () => {
    expect(html).toContain("We call it a standard library in the programmer&#x27;s sense");
  });

  test("is on the archive, approved by the owner", () => {
    expect(registered).toBe(true);
  });

  test("explains the game numbers of extra games with one that a board really has", () => {
    const example = "842152a 29";
    expect(positionTypeExamples2.boards.map((board) => board.game.id)).toContain(example);
    expect(html).toContain(`A game number such as ${example} marks one of the extra games`);
    expect(html).toContain("it left game 842152 at half-move 29, from an attacking position.");
  });

  test("draws its boards with the commit that counted section 4", () => {
    expect(positionTypeExamples2.drawCommit).toBe(typeCounts2.run.commit);
  });

  test("counts in section 4 the whole training set of the first network", () => {
    expect(typeCounts2.run.positions).toBe(fullSetPositions);
  });

  test("links a type's entry in section 3 to its limits only when section 4 prints them", () => {
    const links = [...html.matchAll(/href="#limits-([a-z0-9-]+)"/g)].map(([, type]) => type);
    expect(links.toSorted()).toEqual([...countedIn2.keys()].toSorted());
    for (const type of countedIn2.keys()) {
      expect(html).toContain(`id="limits-${type}"`);
    }
  });

  test("states the one pair that reaches 50% in a sentence, not a table", () => {
    expect(html).toContain(
      "Of the 378 pairs, one reaches 50%: 63.1% of the positions with edge-few-pawns, the rarer type, also have extra-piece-ending, 4.2 times as many as chance would give.",
    );
    expect(html).toContain("When the stronger side has at most one pawn left, its edge is usually an extra piece, not extra pawns.");
  });

  test("prints the page's note on the 3-to-4 step of extra-piece-ending, whose own reason gives only its size", () => {
    expect(html).toContain("An edge of exactly 3 points, such as one extra minor piece, no longer counts.");
  });

  test("prints the page's notes in place of the step reasons that read oddly, and none where the cell says it", () => {
    expect(html).toContain("With one check it would be another type.");
    expect(html).toContain("Both wings move together, because the rule states one number.");
    expect(html).not.toContain("At 1 it would be another type.");
    expect(html).not.toContain("Both center files rammed.");
  });

  test("explains struck and unmoved limits, and opens the overlaps without claiming that types often meet", () => {
    expect(html).toContain("A struck step was left out before the count");
    expect(html).toContain("A limit that is not moved defines its type, keeps another type out, or can&#x27;t move by one step on its own.");
    expect(html).toContain("A position can have several types at once, so we counted how often each pair comes together.");
    expect(html).not.toContain("Many types occur together.");
  });
});
