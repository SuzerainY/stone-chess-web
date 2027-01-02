import type { Metadata } from "next";

import type { Paper } from "@/archive/paper";
import { isPrinted } from "@/archive/paper-pdf";
import { archiveWorks } from "@/archive/published";
import { ArchiveIndex, type ArchiveEntry } from "@/components/archive/archive-index";
import { archiveFooterLinks } from "@/components/archive/paper-route";
import { sharePdf } from "@/components/archive/paper-share";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: `${archiveContent.title} · ${site.name}`,
  description: archiveContent.description,
  alternates: { types: { "application/atom+xml": archiveContent.feed.href } },
};

function entry<P extends Paper>(paper: P): ArchiveEntry<P> {
  return { paper, pdf: sharePdf(paper, isPrinted(paper)) };
}

export default function ArchivePage() {
  const works = archiveWorks().map(({ current, otherEditions }) => ({
    current: entry(current),
    otherEditions: otherEditions.map((paper) => entry(paper)),
  }));
  return (
    <>
      <SiteHeader current="/archive" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pt-10 pb-16">
        <ArchiveIndex works={works} siteUrl={site.url} />
      </main>
      <SiteFooter links={archiveFooterLinks} />
    </>
  );
}
