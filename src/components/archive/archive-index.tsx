import { textContext } from "@/archive/labels";
import { paperPath, versionNumber, type Paper } from "@/archive/paper";
import { ExpandableAbstract } from "@/components/archive/expandable-abstract";
import { PaperAbstract } from "@/components/archive/paper-abstract";
import { PaperShare } from "@/components/archive/paper-share";
import type { SharePdf } from "@/components/archive/share-menu";
import { SiteLink } from "@/components/site-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;

export type ArchiveEntry = { readonly paper: Paper; readonly pdf: SharePdf | undefined };

function EditionLine({ paper }: { paper: Paper }) {
  const line = archiveContent.editionLine(paper.edition);
  return line === undefined ? null : <p className="mt-1 font-medium text-muted-foreground">{line}</p>;
}

type EntryProps = { readonly entry: ArchiveEntry; readonly siteUrl: string };

function Entry({ entry: { paper, pdf }, siteUrl }: EntryProps) {
  const path = paperPath(paper);
  const details = [archiveContent.kindLabels[paper.kind], copy.version(versionNumber(paper)), archiveContent.dateline(paper)];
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

type ArchiveIndexProps = { readonly entries: readonly ArchiveEntry[]; readonly siteUrl: string };

export function ArchiveIndex({ entries, siteUrl }: ArchiveIndexProps) {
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
        {entries.map((entry) => (
          <Entry key={entry.paper.slug} entry={entry} siteUrl={siteUrl} />
        ))}
      </ul>
    </>
  );
}
