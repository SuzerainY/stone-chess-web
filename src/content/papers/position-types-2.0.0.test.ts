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
import { positionTypeExamples2 } from "./position-types-examples";
import { positionTypeLayout2 } from "./position-types-layout";
import { positionTypes2 } from "./position-types-list";

const provisionalDrawCommits = ["5e195ec218bb08b2bfbd162ea43ff1b2a61d5805"];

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
    expect(html).toContain("First published 2026-12-30");
  });

  test("has no References heading, since it cites no references", () => {
    expect(html).not.toContain(`id="${pageIds.references}"`);
  });

  test("labels each side of a proof with a capital", () => {
    expect(html).toContain(">White:</span>");
    expect(html).toContain(">Black:</span>");
    expect(html).not.toMatch(/>(white|black):<\/span>/);
  });

  test("stays off the archive until its boards are stamped with a draw commit on main", () => {
    expect(registered && provisionalDrawCommits.includes(positionTypeExamples2.drawCommit)).toBe(false);
  });
});
