import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { fixtureDraftEdition, fixtureEdition } from "@/archive/testdata/fixture-editions";
import { fixtureDraft, fixturePaper } from "@/archive/testdata/fixture-paper";
import { pdfFileName, pdfPath, type Paper } from "@/archive/paper";
import { works } from "@/archive/works";
import { ArchiveIndex } from "@/components/archive/archive-index";
import { archiveContent, papers } from "@/content/archive";

const copy = archiveContent.labels;
const siteUrl = "https://stonechess.com";
const renderAll = (registered: readonly Paper[], printed: readonly string[] = []) => {
  const entry = <P extends Paper>(paper: P) => ({
    paper,
    pdf: printed.includes(paper.slug) ? { href: pdfPath(paper), fileName: pdfFileName(paper) } : undefined,
  });
  const cards = works(registered).map(({ current, otherEditions }) => ({
    current: entry(current),
    otherEditions: otherEditions.map((paper) => entry(paper)),
  }));
  return renderToStaticMarkup(createElement(ArchiveIndex, { works: cards, siteUrl }));
};
const render = (paper: Paper) => renderAll([paper]);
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

  test("names a paper's edition under its title, and nothing for a paper without one", () => {
    const edition = { ...fixturePaper, edition: { series: "position-types", version: "2.0.0" } } as const;
    expect(render(edition)).toContain(">Position types 2.0.0</p>");
    expect(html).not.toContain("Position types");
  });

  test("opens a draft's abstract with the draft notice", () => {
    expect(render(fixtureDraft)).toContain('role="note"');
    expect(html).not.toContain('role="note"');
  });

  test("calls every work a white paper, and a complete one published", () => {
    const index = renderAll(papers);
    expect(index.match(/>White paper · Revision/g)).toHaveLength(works(papers).length);
    expect(index).toContain(">Published<");
    expect(index).not.toContain(">Complete<");
  });
});

describe("the card of a paper with several editions", () => {
  const registered = [fixtureEdition("2.0.0", "2026-12-20"), fixtureDraftEdition("4.0.0"), fixtureEdition("3.0.0"), fixturePaper];
  const index = renderAll(registered, ["position-types-2.0.0"]);
  const card = index.split('data-slot="card"').find((part) => part.includes("Position types")) ?? "";
  const others = card.slice(card.indexOf(archiveContent.otherEditions));

  test("is one card, opening the newest published edition", () => {
    expect(index.match(/data-slot="card"/g)).toHaveLength(2);
    expect(card.match(/<h2/g)).toHaveLength(1);
    expect(card).toMatch(/<h2[^>]*><a[^>]*href="\/archive\/position-types-3\.0\.0"/);
  });

  test("links the other editions, newest first, each with its date", () => {
    const links = [...others.matchAll(/href="\/archive\/(position-types-[\d.]+)"/g)].map(([, slug]) => slug);
    expect(links).toEqual(["position-types-4.0.0", "position-types-2.0.0"]);
    expect(others).toContain("First published 2026-12-20");
    expect(others).toContain("First drafted 2026-12-28");
  });

  test("keeps the other editions closed until asked for", () => {
    expect(card).toMatch(/<details class="[^"]*"><summary[^>]*>Other editions/);
  });

  test("marks only the draft among them", () => {
    expect(others.match(/>Draft<\/span>/g)).toHaveLength(1);
    expect(others.indexOf(">Draft</span>")).toBeLessThan(others.indexOf("position-types-2.0.0"));
  });

  test("offers the PDF of each one that is printed, named for its edition", () => {
    const pdfs = [...others.matchAll(/href="([^"]+paper\.pdf)"/g)].map(([, href]) => href);
    expect(pdfs).toEqual(["/archive/position-types-2.0.0/paper.pdf"]);
    expect(others).toContain(`aria-label="${copy.downloadPdf}: Position types 2.0.0"`);
  });

  test("has no list while there is one edition", () => {
    expect(render(fixtureEdition("2.0.0"))).not.toContain(archiveContent.otherEditions);
    expect(html).not.toContain(archiveContent.otherEditions);
  });
});
