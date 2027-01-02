import { describe, expect, test } from "vitest";

import { archiveContent } from "@/content/archive";

import { atomFeed, xmlEscape } from "./feed";
import type { Paper } from "./paper";
import { fixtureEdition } from "./testdata/fixture-editions";
import { fixtureDraft, fixturePaper } from "./testdata/fixture-paper";

const head = {
  siteUrl: "https://stonechess.com",
  title: "Stone Chess · Archive",
  author: "Stone Chess",
  titled: archiveContent.markedTitle,
};
const older: Paper = { ...fixturePaper, slug: "older", title: "Older <note>", revisions: [{ date: "2026-11-01", summary: "a" }] };

describe("atomFeed", () => {
  const feed = atomFeed([fixturePaper, older], head, "/archive/feed.xml");

  test("has one entry per revision, newest first, each with its own id", () => {
    const ids = [...feed.matchAll(/<id>(tag:[^<]+)<\/id>/g)].map(([, id]) => id);
    expect(ids).toEqual([
      "tag:stonechess.com,2026-12-29:/archive/label-depth-fixture/v2",
      "tag:stonechess.com,2026-12-28:/archive/label-depth-fixture/v1",
      "tag:stonechess.com,2026-11-01:/archive/older/v1",
    ]);
  });

  test("is updated when its newest revision is", () => {
    expect(feed).toContain("<updated>2026-12-29T00:00:00Z</updated>\n  <entry>");
  });

  test("summarises a first revision with the abstract and a later one with its change", () => {
    expect(feed).toContain("<summary>Deeper labels cut the error by 2.58% on synthetic data.</summary>");
    expect(feed).toContain("<summary>Added the 12-seed result.</summary>");
  });

  test("marks a draft in its title", () => {
    expect(atomFeed([fixtureDraft], head, "/archive/feed.xml")).toContain(`<title>${xmlEscape(`Draft: ${fixtureDraft.title}`)}, revision 1</title>`);
  });

  test("keeps every edition's entries, each named by its edition", () => {
    const editions = atomFeed([fixtureEdition("2.0.0"), fixtureEdition("3.0.0")], head, "/archive/feed.xml");
    for (const version of ["2.0.0", "3.0.0"]) {
      expect(editions).toContain(`<id>tag:stonechess.com,2026-12-29:/archive/position-types-${version}/v1</id>`);
      expect(editions).toContain(`<title>${xmlEscape(fixturePaper.title)} (position types ${version}), revision 1</title>`);
    }
  });

  test("escapes titles", () => {
    expect(feed).toContain("<title>Older &lt;note&gt;, revision 1</title>");
  });
});

describe("xmlEscape", () => {
  test("escapes the five XML characters", () => {
    expect(xmlEscape(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;");
  });
});
