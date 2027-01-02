import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { pageIds, type Block, type Contributions } from "@/archive/paper";
import { fixtureDraft, fixturePaper } from "@/archive/testdata/fixture-paper";
import { commit } from "@/archive/text";
import { PaperView } from "@/components/archive/paper-view";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;
const html = renderToStaticMarkup(createElement(PaperView, { paper: fixturePaper, siteUrl: "https://stonechess.com", pdf: undefined }));
const markup = (text: string) => renderToStaticMarkup(createElement(Fragment, null, text));
const contributions = fixturePaper.contributions as Contributions;

const draftHtml = renderToStaticMarkup(
  createElement(PaperView, { paper: fixtureDraft, siteUrl: "https://stonechess.com", pdf: undefined }),
);

const extra = (blocks: readonly Block[], subsections = false) => ({
  ...fixturePaper,
  sections: [
    {
      id: "extra",
      title: "Extra",
      blocks,
      ...(subsections ? { subsections: [{ id: "extra-part", title: "Extra part", blocks: [] }] } : {}),
    },
    ...fixturePaper.sections,
  ],
});

const render = (paper: typeof fixturePaper) =>
  renderToStaticMarkup(createElement(PaperView, { paper, siteUrl: "https://stonechess.com", pdf: undefined }));

describe("PaperView blocks for reference papers", () => {
  test("prints a code block line for line, as written", () => {
    const shown = render(extra([{ kind: "code", lines: ["./run < in.txt", "second line"] }]));
    expect(shown).toContain(">./run &lt; in.txt\nsecond line</pre>");
  });

  test("numbers a numbered list and bullets a plain one", () => {
    const section = (numbered: boolean) =>
      render(extra([{ kind: "list", ...(numbered ? { numbered: true as const } : {}), items: [["Read."]] }]))
        .split('<section aria-labelledby="extra">')[1]
        ?.split("</section>")[0];
    expect(section(true)).toContain('<ol class="mt-4 space-y-2 pl-6 leading-7 list-decimal"><li>Read.</li></ol>');
    expect(section(false)).toContain('<ul class="mt-4 space-y-2 pl-6 leading-7 list-disc"><li>Read.</li></ul>');
  });

  test("heads a subsection with its section's number", () => {
    expect(render(extra([], true))).toContain('<h3 id="extra-part" class="mt-10 scroll-mt-20 text-lg font-semibold tracking-tight">1.1 Extra part</h3>');
  });
});

describe("PaperView", () => {
  test("labels a draft above its title and opens its summary with the draft notice", () => {
    const notice = markup(archiveContent.statusNotices.draft ?? "");
    const label = draftHtml.indexOf(">Draft</span>");
    expect(label).toBeGreaterThan(-1);
    expect(label).toBeLessThan(draftHtml.indexOf("<h1"));
    expect(draftHtml.indexOf(notice)).toBeGreaterThan(draftHtml.indexOf(`id="${pageIds.abstract}"`));
    expect(draftHtml.indexOf(notice)).toBeLessThan(draftHtml.indexOf(markup(copy.contributions)));
  });

  test("dates a draft from its first draft, and a published paper from its publication", () => {
    expect(draftHtml).toContain("First drafted 2026-12-28, updated 2026-12-29");
    expect(draftHtml).not.toContain("First published");
    expect(html).toContain("First published 2026-12-29, updated 2026-12-29");
    expect(html).not.toContain("First drafted");
  });

  test("shows no draft label or notice on a paper that is not a draft", () => {
    expect(html).not.toContain('role="note"');
    expect(html).not.toContain(">Draft</span>");
  });

  test.each([...fixturePaper.sections.map((section) => section.id), ...Object.values(pageIds)])(
    "gives %s an anchor",
    (id) => {
      expect(html).toContain(` id="${id}"`);
    },
  );

  test("offers a Share menu by the byline, kept out of print, with the page's own address for print", () => {
    expect(html).toContain(`${copy.share}</button>`);
    expect(html).toContain('<div class="mt-4 flex flex-wrap items-center gap-2 print:hidden">');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain(markup(copy.onlineAt("https://stonechess.com/archive/label-depth-fixture")));
    expect(html).not.toContain("Newest edition");
    expect(html.indexOf(`${copy.share}</button>`)).toBeLessThan(html.indexOf(`id="${pageIds.abstract}"`));
  });

  test("numbers figures and tables apart, and titles each chart for screen readers", () => {
    expect(html).toContain('<figure id="gain-bars"');
    expect(html).toContain("<title>Figure 1</title>");
    expect(html).toContain("<title>Figure 2</title>");
    expect(html).toContain('<div id="gain-by-men"');
  });

  test("captions a figure above its chart, as a table is captioned", () => {
    const figure = html.slice(html.indexOf('<figure id="gain-bars"'));
    expect(figure.indexOf("<figcaption")).toBeLessThan(figure.indexOf("<svg"));
  });

  test("dashes the reference curve so it reads apart from the measured one", () => {
    expect(html.match(/stroke-dasharray="6 4"/g)?.length).toBeGreaterThanOrEqual(1);
  });

  test("writes maths as MathML", () => {
    expect(html).toContain("<math");
    expect(html).toContain('<math display="block"');
  });

  test("draws an example board with its pieces, name and side to move", () => {
    const boards: Block = {
      kind: "boards",
      note: ["Drawn for clarity."],
      boards: [{ name: "Lone kings", fen: "4k3/8/8/8/8/8/8/4K3 b - - 0 1", text: ["Only kings."] }],
    };
    const paper = { ...fixturePaper, appendices: [{ id: "boards", title: "Boards", blocks: [boards] }] };
    const drawn = renderToStaticMarkup(createElement(PaperView, { paper, siteUrl: "https://stonechess.com", pdf: undefined }));
    expect(drawn).toContain('aria-label="Example of Lone kings, Black to move"');
    expect(drawn).toContain('<piece class="black king" style="left:50%;top:0%"></piece>');
    expect(drawn).toContain('<piece class="white king" style="left:50%;top:87.5%"></piece>');
    expect(drawn).toContain("Drawn for clarity.");
  });

  test("shows a board's last move, whose turn it is and its scores", () => {
    const boards: Block = {
      kind: "boards",
      note: ["One move."],
      boards: [
        {
          name: "King step",
          fen: "4k3/8/8/8/8/8/4K3/8 b - - 1 1",
          lastMove: ["e1", "e2"],
          scores: [{ search: "5,000 nodes", score: ["+0.40"] }],
          text: ["The king moved."],
        },
      ],
    };
    const paper = { ...fixturePaper, appendices: [{ id: "boards", title: "Boards", blocks: [boards] }] };
    const drawn = renderToStaticMarkup(createElement(PaperView, { paper, siteUrl: "https://stonechess.com", pdf: undefined }));
    expect(drawn).toContain('<square class="last-move" style="left:50%;top:87.5%"></square>');
    expect(drawn).toContain('<square class="last-move" style="left:50%;top:75%"></square>');
    expect(drawn).toContain("Black to move</p>");
    expect(drawn).toMatch(/<dt[^>]*>5,000 nodes<\/dt><dd[^>]*>\+0\.40<\/dd>/);
  });

  test("links a commit to the engine repository, and shows it as code", () => {
    const paper = { ...fixturePaper, abstract: ["Built at ", commit("33ea413"), "."] };
    expect(renderToStaticMarkup(createElement(PaperView, { paper, siteUrl: "https://stonechess.com", pdf: undefined }))).toMatch(
      /<a [^>]*href="https:\/\/github\.com\/SuzerainY\/stone-chess-go\/commit\/33ea413"[^>]*><code[^>]*>33ea413<\/code><\/a>/,
    );
  });

  test("links a citation to its numbered reference", () => {
    expect(html).toContain('href="#ref-talkchess"');
    expect(html).toContain('<li id="ref-talkchess"');
  });

  test("shows a pending result with the date its rule was fixed", () => {
    expect(html).toContain(markup(copy.pending));
    expect(html).toContain(markup(copy.rule("2026-12-27")));
  });

  test("names the accountable person and what they answer for", () => {
    expect(html).toContain(markup(copy.accountable(contributions.accountable)));
    expect(html).toContain(markup(contributions.accountable.statement));
  });

  test("says what the AI agents are", () => {
    expect(html).toContain(markup("The agents are AI models working under role briefs, not people."));
  });

  test.each(contributions.groups.flatMap((group) => group.agents))("names $name as an AI agent with its role and model", (agent) => {
    expect(html).toContain(markup(`${agent.name}, ${agent.role} (AI agent, ${agent.model})`));
  });

  test("gives each session's agents their own model", () => {
    expect(html).toContain(markup("Angela, product lead (AI agent, two language models)"));
    expect(html).toContain(markup("Angela, product lead (AI agent, a language model)"));
  });

  test("credits each piece of work to the agents who did it, by session", () => {
    expect(html).toContain(markup("In the engine session"));
    expect(html).toContain(markup("Angela, Chad and Murphy:"));
    expect(html).toContain(markup("checked the hashes"));
  });

  test("states each figure's data and code licences beside its evidence", () => {
    expect(html).toContain(markup("Data CC0 1.0 · Code MIT"));
  });

  test("shows a derived cell's value with its derivation under the table", () => {
    expect(html).toContain(markup("Gap = few men less many men: 4.2 − 1.5 = 2.70%"));
  });

  test("opens with the findings", () => {
    expect(html.indexOf("Few men gain most")).toBeLessThan(html.indexOf(' id="method"'));
  });

  test("closes the abstract with the outlook, after the findings", () => {
    const outlook = html.indexOf("Next, we will test deeper labels.");
    expect(outlook).toBeGreaterThan(html.indexOf("Few men gain most"));
    expect(outlook).toBeLessThan(html.indexOf(' id="method"'));
  });

  test("letters appendices after the references", () => {
    expect(html).toContain(markup("Appendix A. Rule for example positions"));
    expect(html.indexOf(' id="example-rule"')).toBeGreaterThan(html.indexOf(' id="references"'));
  });

  test("offers BibTeX naming the accountable person", () => {
    expect(html).toContain(markup("note = {Revision 2, updated 2026-12-29. Accountable: A. Owner (project owner)}"));
  });
});
