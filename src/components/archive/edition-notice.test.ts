import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import type { Paper } from "@/archive/paper";
import { fixtureDraftEdition, fixtureEdition } from "@/archive/testdata/fixture-editions";
import { supersession } from "@/archive/works";
import { EditionNotice } from "@/components/archive/edition-notice";

const old = fixtureEdition("2.0.0");

const render = (papers: readonly Paper[], paper: Paper) =>
  renderToStaticMarkup(createElement(EditionNotice, { supersession: supersession(papers, paper) }));

const paragraphs = (html: string) =>
  [...html.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map(([, text = ""]) => text.replaceAll(/<[^>]+>/g, "").replaceAll("&#x27;", "'"));

describe("EditionNotice", () => {
  const html = render([old, fixtureEdition("3.0.0")], old);

  test("names both editions in full and warns against mixing their figures, with the link on a line of its own", () => {
    expect(paragraphs(html)).toEqual([
      "A newer edition exists: position types 3.0.0. This page describes position types 2.0.0 and stays here for work " +
        "that cites it. Its figures are for position types 2.0.0 only. Don't compare them with figures from another " +
        "version unless both are computed again under one.",
      "Open the newest edition",
    ]);
  });

  test("links the newest edition's own address", () => {
    expect(html).toContain('href="/archive/position-types-3.0.0"');
  });

  test("stays out of the printed paper", () => {
    expect(html).toContain("print:hidden");
  });

  test("is not shown on the newest published edition, even while a newer one is a draft", () => {
    expect(render([old, fixtureDraftEdition("3.0.0")], old)).toBe("");
  });
});
