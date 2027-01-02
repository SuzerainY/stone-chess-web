import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { plainText } from "@/archive/citation";
import { contents } from "@/archive/contents";
import { isPrinted } from "@/archive/paper-pdf";
import { paperDigest, paperDigestMeta } from "@/archive/pdf";
import { archivePaper, archiveSupersession } from "@/archive/published";
import { EditionNotice } from "@/components/archive/edition-notice";
import { BackToArchive, PaperContents } from "@/components/archive/paper-contents";
import { sharePdf } from "@/components/archive/paper-share";
import { PaperView } from "@/components/archive/paper-view";
import { SectionBar } from "@/components/archive/section-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export const archiveFooterLinks = [site.links.github, site.links.lichess, archiveContent.link];

export function paperMetadata(slug: string): Metadata {
  const paper = archivePaper(slug);
  if (paper === undefined) {
    return {};
  }
  const title = archiveContent.markedTitle(paper);
  const description = archiveContent.markedDescription(paper, plainText(paper.abstract));
  return {
    title: `${title} · ${site.name}`,
    description,
    alternates: { types: { "application/atom+xml": archiveContent.feed.href } },
    openGraph: { type: "article", siteName: site.name, title, description },
    other: { [paperDigestMeta]: paperDigest(paper, site.url) },
  };
}

export function PaperRoute({ slug }: { slug: string }) {
  const paper = archivePaper(slug);
  if (paper === undefined) {
    notFound();
  }
  const pdf = sharePdf(paper, isPrinted(paper));
  const entries = contents(paper, archiveContent.labels);
  return (
    <>
      <SiteHeader current="/archive" />
      <SectionBar entries={entries} label={archiveContent.contentsLabel} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pt-10 pb-16 max-lg:[&_[id]]:scroll-mt-[calc(var(--header-height)+var(--section-bar-height)+1.5rem)] print:max-w-none print:p-px">
        <BackToArchive link={archiveContent.backLink} className="mb-6 inline-flex lg:hidden print:hidden" />
        <EditionNotice supersession={archiveSupersession(paper)} />
        <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-12 print:block">
          <PaperContents entries={entries} label={archiveContent.contentsLabel} back={archiveContent.backLink} />
          <PaperView paper={paper} siteUrl={site.url} pdf={pdf} />
        </div>
      </main>
      <SiteFooter links={archiveFooterLinks} />
    </>
  );
}
