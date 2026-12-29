import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { plainText } from "@/archive/citation";
import { pdfFileName, pdfPath } from "@/archive/paper";
import { sitePdf } from "@/archive/paper-pdf";
import { paperDigest, paperDigestMeta } from "@/archive/pdf";
import { archivePaper } from "@/archive/published";
import { PaperView } from "@/components/archive/paper-view";
import { SiteFooter } from "@/components/site-footer";
import { SubpageHeader } from "@/components/subpage-header";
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
  const pdf = sitePdf(paper) === undefined ? undefined : { href: pdfPath(paper), fileName: pdfFileName(paper) };
  return (
    <>
      <SubpageHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pt-10 pb-16 print:max-w-none print:p-0">
        <PaperView paper={paper} siteUrl={site.url} pdf={pdf} />
      </main>
      <SiteFooter links={archiveFooterLinks} />
    </>
  );
}
