import { ChevronRightIcon } from "lucide-react";

import { textContext } from "@/archive/labels";
import { paperPath, revisionNumber, type Paper } from "@/archive/paper";
import type { EditionPaper } from "@/archive/works";
import { ExpandableAbstract } from "@/components/archive/expandable-abstract";
import { PaperAbstract } from "@/components/archive/paper-abstract";
import { PaperShare } from "@/components/archive/paper-share";
import type { SharePdf } from "@/components/archive/share-menu";
import { StatusBadge } from "@/components/archive/status-badge";
import { SiteLink } from "@/components/site-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;

export type ArchiveEntry<P extends Paper = Paper> = { readonly paper: P; readonly pdf: SharePdf | undefined };

export type ArchiveWork = { readonly current: ArchiveEntry; readonly otherEditions: readonly ArchiveEntry<EditionPaper>[] };

function EditionLine({ paper }: { paper: Paper }) {
  const line = archiveContent.editionLine(paper.edition);
  return line === undefined ? null : <p className="mt-1 font-medium text-muted-foreground">{line}</p>;
}

function EditionPdf({ edition, pdf }: { edition: string; pdf: SharePdf | undefined }) {
  return pdf === undefined ? null : (
    <SiteLink
      href={pdf.href}
      download={pdf.fileName}
      aria-label={`${copy.downloadPdf}: ${edition}`}
      className="underline underline-offset-4 hover:text-foreground"
    >
      {copy.downloadPdf}
    </SiteLink>
  );
}

function OtherEdition({ entry: { paper, pdf } }: { entry: ArchiveEntry<EditionPaper> }) {
  const edition = archiveContent.editionName(paper.edition);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <SiteLink href={paperPath(paper)} className="font-medium text-foreground underline underline-offset-4">
        {edition}
      </SiteLink>
      <StatusBadge paper={paper} />
      <span>{archiveContent.firstDate(paper)}</span>
      <EditionPdf edition={edition} pdf={pdf} />
    </li>
  );
}

function OtherEditions({ entries }: { entries: readonly ArchiveEntry<EditionPaper>[] }) {
  return entries.length === 0 ? null : (
    <details className="group/editions mb-4">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-x-1.5 rounded-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        {archiveContent.otherEditions}
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open/editions:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <ul className="mt-2 space-y-2 text-muted-foreground">
        {entries.map((entry) => (
          <OtherEdition key={entry.paper.slug} entry={entry} />
        ))}
      </ul>
    </details>
  );
}

type WorkCardProps = { readonly work: ArchiveWork; readonly siteUrl: string };

function WorkCard({ work, siteUrl }: WorkCardProps) {
  const { paper, pdf } = work.current;
  const path = paperPath(paper);
  const details = [archiveContent.paperLabel, copy.revision(revisionNumber(paper)), archiveContent.dateline(paper)];
  return (
    <li>
      <Card size="sm">
        <CardContent>
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-heading text-lg leading-snug font-semibold tracking-tight">
              <SiteLink href={path} className="underline-offset-4 hover:underline">
                {paper.title}
              </SiteLink>
            </h2>
            <Badge variant="secondary">{archiveContent.statusLabels[paper.status]}</Badge>
          </div>
          <EditionLine paper={paper} />
          <p className="mt-1 mb-3 text-muted-foreground">{details.join(" · ")}</p>
          <OtherEditions entries={work.otherEditions} />
          <ExpandableAbstract
            label={copy.abstract}
            paperTitle={paper.title}
            actions={<PaperShare paper={paper} url={`${siteUrl}${path}`} pdf={pdf} />}
          >
            <PaperAbstract paper={paper} context={textContext(paper, path)} />
          </ExpandableAbstract>
        </CardContent>
      </Card>
    </li>
  );
}

type ArchiveIndexProps = { readonly works: readonly ArchiveWork[]; readonly siteUrl: string };

export function ArchiveIndex({ works, siteUrl }: ArchiveIndexProps) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{archiveContent.title}</h1>
      <p className="passages mt-3 max-w-3xl text-muted-foreground">{archiveContent.intro}</p>
      <p className="mt-2 text-sm">
        <SiteLink href={archiveContent.feed.href} className="text-muted-foreground underline underline-offset-4">
          {archiveContent.feed.label}
        </SiteLink>
      </p>
      <ul className="mt-8 flex flex-col gap-3">
        {works.map((work) => (
          <WorkCard key={work.current.paper.slug} work={work} siteUrl={siteUrl} />
        ))}
      </ul>
    </>
  );
}
