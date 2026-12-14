import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { Roadmap } from "@/components/roadmap";
import { site } from "@/content/site";

const phases = site.roadmap.phases;
const html = renderToStaticMarkup(createElement(Roadmap));
const markup = (text: string) => renderToStaticMarkup(createElement(Fragment, null, text));
const count = (haystack: string, needle: string) => haystack.split(needle).length - 1;

function folded(text: string): boolean {
  const at = html.indexOf(markup(text));
  expect(at).toBeGreaterThanOrEqual(0);
  const before = html.slice(0, at);
  return count(before, "<details") > count(before, "</details>");
}

const shownLines = phases.flatMap((phase) => [phase.result, phase.target]).filter((line) => line !== undefined);

describe("roadmap", () => {
  test.each(phases)("folds $title only when it is not in progress", (phase) => {
    expect(folded(phase.title)).toBe(phase.status !== "current");
  });

  test.each(phases)("folds the features of $title with its title", (phase) => {
    const first = phase.features[0];
    expect(folded(typeof first === "string" ? first : first.label)).toBe(folded(phase.title));
  });

  test.each(shownLines)("keeps %s outside every fold", (line) => {
    expect(folded(line)).toBe(false);
  });
});
