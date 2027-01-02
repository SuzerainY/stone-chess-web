import { plainText } from "./citation";
import { lastUpdated, paperPath, type Paper } from "./paper";

export type FeedHead = {
  readonly siteUrl: string;
  readonly title: string;
  readonly author: string;
  readonly titled: (paper: Paper) => string;
};

const xmlEntities: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

export function xmlEscape(value: string): string {
  return value.replaceAll(/[&<>"']/g, (character) => xmlEntities[character] ?? character);
}

const atTime = (date: string) => `${date}T00:00:00Z`;

type Entry = { readonly date: string; readonly xml: string };

function entries(paper: Paper, head: FeedHead): Entry[] {
  const url = `${head.siteUrl}${paperPath(paper)}`;
  const host = new URL(head.siteUrl).host;
  return paper.revisions.map((revision, index) => ({
    date: revision.date,
    xml: `  <entry>
    <id>tag:${host},${revision.date}:${paperPath(paper)}/v${index + 1}</id>
    <title>${xmlEscape(`${head.titled(paper)}, revision ${index + 1}`)}</title>
    <link href="${xmlEscape(url)}"/>
    <updated>${atTime(revision.date)}</updated>
    <summary>${xmlEscape(index === 0 ? plainText(paper.abstract) : revision.summary)}</summary>
  </entry>`,
  }));
}

export function atomFeed(papers: readonly Paper[], head: FeedHead, feedPath: string): string {
  const updated = papers.map(lastUpdated).toSorted().at(-1) ?? "1970-01-01";
  const items = papers
    .flatMap((paper) => entries(paper, head))
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .map((entry) => entry.xml);
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${xmlEscape(`${head.siteUrl}${feedPath}`)}</id>
  <title>${xmlEscape(head.title)}</title>
  <author><name>${xmlEscape(head.author)}</name></author>
  <link rel="self" href="${xmlEscape(`${head.siteUrl}${feedPath}`)}"/>
  <link href="${xmlEscape(`${head.siteUrl}/archive`)}"/>
  <updated>${atTime(updated)}</updated>
${items.join("\n")}
</feed>
`;
}
