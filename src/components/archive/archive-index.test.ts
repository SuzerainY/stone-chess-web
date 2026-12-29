import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { fixtureDraft, fixturePaper } from "@/archive/testdata/fixture-paper";
import { ArchiveIndex } from "@/components/archive/archive-index";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;
const siteUrl = "https://stonechess.com";
const render = (paper: typeof fixturePaper | typeof fixtureDraft) =>
  renderToStaticMarkup(createElement(ArchiveIndex, { entries: [{ paper, pdf: undefined }], siteUrl }));
const html = render(fixturePaper);

describe("ArchiveIndex", () => {
  test("holds each paper's whole abstract, with its findings, closed until asked for", () => {
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Few men gain most");
    expect(html).toContain("Next, we will test deeper labels.");
  });

  test("points an abstract's section links at the paper's page", () => {
    expect(html).toContain('href="/archive/label-depth-fixture#gain-by-men"');
    expect(html).not.toContain('href="#');
  });

  test("offers the Share menu on each paper", () => {
    expect(html).toContain(`${copy.share}</button>`);
  });

  test("opens a draft's abstract with the draft notice", () => {
    expect(render(fixtureDraft)).toContain('role="note"');
    expect(html).not.toContain('role="note"');
  });
});
