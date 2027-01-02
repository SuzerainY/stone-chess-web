import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { PaperContents } from "@/components/archive/paper-contents";
import { archiveContent } from "@/content/archive";

const entries = [
  { id: "types", label: "3. The types", depth: 0 },
  { id: "pawns", label: "3.1 Pawns", depth: 1 },
  { id: "passed", label: "3.1.1 Passed pawns", depth: 2 },
];

test("the contents list indents each level by one more step, inside the link so the rail stays straight", () => {
  const html = renderToStaticMarkup(
    createElement(PaperContents, { entries, label: archiveContent.contentsLabel, back: archiveContent.backLink }),
  );
  const indents = [...html.matchAll(/style="padding-left:([\d.]+)rem"[^>]*href="#(\w+)"/g)].map(([, rem, id]) => [id, rem]);
  expect(indents).toEqual([
    ["types", "0.75"],
    ["pawns", "1.5"],
    ["passed", "2.25"],
  ]);
});
