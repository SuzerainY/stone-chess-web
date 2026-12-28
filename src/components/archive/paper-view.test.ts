import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { pageIds } from "@/archive/paper";
import { fixturePaper } from "@/archive/testdata/fixture-paper";
import { PaperView } from "@/components/archive/paper-view";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;
const html = renderToStaticMarkup(createElement(PaperView, { paper: fixturePaper, siteUrl: "https://stonechess.com" }));
const markup = (text: string) => renderToStaticMarkup(createElement(Fragment, null, text));
const agents = fixturePaper.contributions?.agents ?? [];

describe("PaperView", () => {
  test.each([...fixturePaper.sections.map((section) => section.id), ...Object.values(pageIds)])(
    "gives %s an anchor",
    (id) => {
      expect(html).toContain(` id="${id}"`);
    },
  );

  test("numbers figures and tables apart, and titles each chart for screen readers", () => {
    expect(html).toContain('<figure id="gain-bars"');
    expect(html).toContain("<title>Figure 1</title>");
    expect(html).toContain("<title>Figure 2</title>");
    expect(html).toContain('<div id="gain-by-men"');
  });

  test("dashes the reference curve so it reads apart from the measured one", () => {
    expect(html.match(/stroke-dasharray="6 4"/g)?.length).toBeGreaterThanOrEqual(1);
  });

  test("writes maths as MathML", () => {
    expect(html).toContain("<math");
    expect(html).toContain('<math display="block"');
  });

  test("links a citation to its numbered reference", () => {
    expect(html).toContain('href="#ref-talkchess"');
    expect(html).toContain('<li id="ref-talkchess"');
  });

  test("shows a pending result with the date its rule was fixed", () => {
    expect(html).toContain(markup(copy.pending));
    expect(html).toContain(markup(copy.rule("2026-12-27")));
  });

  test("names the accountable person", () => {
    expect(html).toContain(markup(copy.accountable({ name: "A. Owner", role: "project owner" })));
  });

  test.each(agents)("names $name as an AI agent with its role, model and work", (agent) => {
    expect(html).toContain(markup(`${agent.name}, ${agent.role} — AI agent (${agent.model}): ${agent.work}`));
  });

  test("offers BibTeX naming the accountable person", () => {
    expect(html).toContain(markup("note = {Version 2, updated 2026-12-29. Accountable: A. Owner (project owner)}"));
  });
});
