import { atomFeed } from "@/archive/feed";
import { archivePapers } from "@/archive/published";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export function GET() {
  const papers = archivePapers();
  const head = {
    siteUrl: site.url,
    title: `${site.name} · ${archiveContent.title}`,
    author: archiveContent.author,
    titled: archiveContent.markedTitle,
  };
  return new Response(atomFeed(papers, head, archiveContent.feed.href), {
    headers: { "Content-Type": "application/atom+xml; charset=utf-8" },
  });
}
