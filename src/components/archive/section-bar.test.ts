import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { ContentsList } from "@/components/archive/paper-contents";
import { SectionBar } from "@/components/archive/section-bar";
import { archiveContent } from "@/content/archive";

const entries = [
  { id: "abstract", label: "Abstract", depth: 0 },
  { id: "types", label: "1. The types", depth: 0 },
  { id: "pawns", label: "1.1 Pawns", depth: 1 },
];

describe("the section bar", () => {
  const html = renderToStaticMarkup(createElement(SectionBar, { entries, label: archiveContent.contentsLabel }));

  test("is a closed button named by what it opens and the section being read, the first until the page is measured", () => {
    const [button = ""] = /<button.*<\/button>/.exec(html) ?? [];
    expect(button).toContain('aria-expanded="false"');
    expect([...button.matchAll(/<span[^>]*>([^<]+)</g)].map(([, text]) => text)).toEqual(["On this page", "Abstract"]);
  });

  test("stays out of print and off screens wide enough for the list beside the paper", () => {
    expect(html).toMatch(/^<div class="[^"]*\blg:hidden print:hidden"/);
  });
});

test("the contents list marks the section being read, and no other", () => {
  const html = renderToStaticMarkup(
    createElement(ContentsList, { entries, current: "pawns", className: "", itemClassName: "" }),
  );
  expect([...html.matchAll(/aria-current="location"[^>]*href="#(\w+)"/g)].map(([, id]) => id)).toEqual(["pawns"]);
  expect(html.match(/aria-current=/g)).toHaveLength(1);
});
