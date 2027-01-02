import { describe, expect, test } from "vitest";

import type { Paper } from "./paper";
import { fixtureDraftEdition, fixtureEdition } from "./testdata/fixture-editions";
import { fixturePaper } from "./testdata/fixture-paper";
import { currentEdition, supersession, works } from "./works";

const slugs = (papers: readonly Paper[]) => papers.map((paper) => paper.slug);
const current = (papers: readonly Paper[]) => currentEdition(papers, "position-types")?.slug;

describe("currentEdition", () => {
  test("is the highest version by number, not by text", () => {
    expect(current([fixtureEdition("2.0.0"), fixtureEdition("10.0.0"), fixtureEdition("2.1.0")])).toBe("position-types-10.0.0");
  });

  test("compares minor and patch numbers too", () => {
    expect(current([fixtureEdition("2.9.0"), fixtureEdition("2.10.0")])).toBe("position-types-2.10.0");
    expect(current([fixtureEdition("2.0.10"), fixtureEdition("2.0.9")])).toBe("position-types-2.0.10");
  });

  test("is the newest published edition while a newer one is a draft", () => {
    expect(current([fixtureDraftEdition("3.0.0"), fixtureEdition("2.0.0")])).toBe("position-types-2.0.0");
  });

  test("is the newest draft when nothing is published", () => {
    expect(current([fixtureDraftEdition("2.0.0"), fixtureDraftEdition("2.1.0")])).toBe("position-types-2.1.0");
  });

  test("is missing for a series without editions", () => {
    expect(current([fixturePaper])).toBeUndefined();
  });
});

describe("works", () => {
  test("group a series' editions under its current one, newest first, and leave other papers alone", () => {
    const registered = [fixtureEdition("2.0.0"), fixtureEdition("10.0.0"), fixturePaper, fixtureEdition("2.1.0")];
    const found = works(registered).map((work) => [work.current.slug, slugs(work.otherEditions)]);
    expect(found).toHaveLength(2);
    expect(found).toContainEqual(["position-types-10.0.0", ["position-types-2.1.0", "position-types-2.0.0"]]);
    expect(found).toContainEqual([fixturePaper.slug, []]);
  });

  test("keep a newer draft among the other editions", () => {
    const [work] = works([fixtureEdition("2.0.0"), fixtureDraftEdition("3.0.0")]);
    expect(work?.current.slug).toBe("position-types-2.0.0");
    expect(slugs(work?.otherEditions ?? [])).toEqual(["position-types-3.0.0"]);
  });

  test("are ordered by their current edition's date, so a correction to an old edition moves nothing", () => {
    const corrected = fixtureEdition("2.0.0", "2027-02-01");
    const order = works([corrected, fixtureEdition("3.0.0", "2026-12-01"), fixturePaper]).map((work) => work.current.slug);
    expect(order).toEqual([fixturePaper.slug, "position-types-3.0.0"]);
  });
});

describe("supersession", () => {
  const [old, middle, newest] = [fixtureEdition("2.0.0"), fixtureEdition("2.1.0"), fixtureEdition("3.0.0")];

  test("leads from every older edition straight to the newest published one", () => {
    const registered = [old, middle, newest, fixtureDraftEdition("4.0.0")];
    expect(supersession(registered, old)).toEqual({ shown: old, newest });
    expect(supersession(registered, middle)).toEqual({ shown: middle, newest });
  });

  test("is missing for the newest published edition and for a newer draft", () => {
    const draft = fixtureDraftEdition("4.0.0");
    expect(supersession([old, newest, draft], newest)).toBeUndefined();
    expect(supersession([old, newest, draft], draft)).toBeUndefined();
  });

  test("is missing while every edition is a draft", () => {
    const draft = fixtureDraftEdition("2.0.0");
    expect(supersession([draft, fixtureDraftEdition("3.0.0")], draft)).toBeUndefined();
  });

  test("is missing for a paper that is not an edition", () => {
    expect(supersession([fixturePaper, old, newest], fixturePaper)).toBeUndefined();
  });
});
