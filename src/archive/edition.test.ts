import { describe, expect, test } from "vitest";

import { positionTypes2 } from "@/content/papers/position-types-list";

import { paperProblems } from "./checks";
import { editionRedirect } from "./edition";
import { editionSlug, latestEdition, type Paper } from "./paper";
import { fixtureEvidence, fixturePaper } from "./testdata/fixture-paper";
import { fixtureExamples } from "./testdata/position-types/examples";
import { typeEntry, type TypeEntryBlock } from "./type-entry";
import { listedType } from "./type-list";

function edition(version: string): Paper {
  return { ...fixturePaper, slug: `position-types-${version}`, edition: { series: "position-types", version } };
}

function outpostEntry(): TypeEntryBlock {
  const type = listedType(positionTypes2, "outpost");
  const block = type === undefined ? undefined : typeEntry(positionTypes2, fixtureExamples([]), type, undefined);
  if (block === undefined) {
    throw new Error("no outpost entry");
  }
  return block;
}

function withEntry(paper: Paper, block: TypeEntryBlock): Paper {
  const [first, ...rest] = paper.sections;
  return first === undefined ? paper : { ...paper, sections: [{ ...first, blocks: [...first.blocks, block] }, ...rest] };
}

describe("editions", () => {
  test("name an edition's page by its series and version", () => {
    expect(editionSlug({ series: "position-types", version: "2.0.0" })).toBe("position-types-2.0.0");
  });

  test("find the latest edition by version number, not by text", () => {
    const papers = [edition("2.0.0"), edition("10.0.0"), edition("2.1.0"), fixturePaper];
    expect(latestEdition(papers, "position-types")?.slug).toBe("position-types-10.0.0");
    expect(latestEdition([fixturePaper], "position-types")).toBeUndefined();
  });

  test("send the series address to its latest edition with a temporary redirect", () => {
    const response = editionRedirect([edition("2.0.0"), edition("2.1.0")], "position-types");
    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe("/archive/position-types-2.1.0");
  });

  test("answer the series address with not found while no edition is registered", () => {
    expect(editionRedirect([fixturePaper], "position-types").status).toBe(404);
  });

  test("accept an edition whose slug is its series and version, holding type entries", () => {
    expect(paperProblems(withEntry(edition("2.0.0"), outpostEntry()), fixtureEvidence)).toEqual([]);
  });

  test("refuse an edition whose slug is not its series and version", () => {
    expect(paperProblems({ ...edition("2.0.0"), slug: "position-types" }, fixtureEvidence)).toContain(
      "an edition's slug must be its series and version",
    );
  });

  test("refuse an edition whose version is not major.minor.patch", () => {
    expect(paperProblems(edition("2.0"), fixtureEvidence)).toContain("an edition's version must be major.minor.patch");
    expect(paperProblems(edition("2.0.01"), fixtureEvidence)).toContain("an edition's version must be major.minor.patch");
  });

  test("refuse type entries in a paper that is not an edition of the list", () => {
    expect(paperProblems(withEntry(fixturePaper, outpostEntry()), fixtureEvidence)).toContain(
      "a paper of position types must be an edition of its list",
    );
  });

  test("refuse a type board whose position is not legal", () => {
    const entry = outpostEntry();
    const [board] = entry.boards;
    const broken = { ...entry, boards: [{ ...board, fen: "8/8/8/8/8/8/8/8 w - - 0 1" }] } as const;
    expect(paperProblems(withEntry(edition("2.0.0"), broken), fixtureEvidence)).toContain(
      "the board outpost member is not a legal position",
    );
  });
});
