import { atomFeed } from "@/archive/feed";
import { visiblePapers } from "@/archive/published";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export function GET() {
  const papers = visiblePapers();
  if (papers.length === 0) {
    return new Response(null, { status: 404 });
  }
  const head = { siteUrl: site.url, title: `${site.name} · ${archiveContent.title}`, author: archiveContent.author };
  return new Response(atomFeed(papers, head, archiveContent.feed.href), {
    headers: { "Content-Type": "application/atom+xml; charset=utf-8" },
  });
}
