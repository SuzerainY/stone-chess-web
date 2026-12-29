import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { SiteLink } from "@/components/site-link";
import type { Href } from "@/content/site";

const render = (href: Href, download?: string) => renderToStaticMarkup(createElement(SiteLink, { href, download }));

describe("SiteLink", () => {
  test.each<Href>([
    "https://github.com/SuzerainY/stone-chess-go",
    "/archive/label-depth-by-position/evidence/trial/report.txt",
    "/archive/label-depth-by-position/evidence/trial/provenance.json",
    "/archive/feed.xml",
  ])("opens %s in a new tab", (href) => {
    expect(render(href)).toContain('target="_blank" rel="noopener noreferrer"');
  });

  test.each<Href>(["#limits", "/", "/#roadmap", "/play", "/archive", "/archive/label-depth-by-position", "/archive/label-depth-by-position#limits"])(
    "keeps %s, a move within the site, in the same tab",
    (href) => {
      expect(render(href)).not.toContain("target=");
    },
  );

  test("downloads a file without opening a tab", () => {
    expect(render("/archive/label-depth-by-position/paper.pdf", "paper.pdf")).not.toContain("target=");
  });
});
