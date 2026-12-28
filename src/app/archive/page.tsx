import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { visiblePapers } from "@/archive/published";
import { ArchiveIndex } from "@/components/archive/archive-index";
import { archiveFooterLinks } from "@/components/archive/paper-route";
import { SiteFooter } from "@/components/site-footer";
import { SubpageHeader } from "@/components/subpage-header";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: `${archiveContent.title} · ${site.name}`,
  description: archiveContent.description,
  alternates: { types: { "application/atom+xml": archiveContent.feed.href } },
};

export default function ArchivePage() {
  const papers = visiblePapers();
  if (papers.length === 0) {
    notFound();
  }
  return (
    <>
      <SubpageHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pt-10 pb-16">
        <ArchiveIndex papers={papers} />
      </main>
      <SiteFooter links={archiveFooterLinks} />
    </>
  );
}
