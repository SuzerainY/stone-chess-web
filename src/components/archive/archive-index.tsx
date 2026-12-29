import { plainText } from "@/archive/citation";
import { firstPublished, lastUpdated, paperPath, versionNumber, type Paper } from "@/archive/paper";
import { SiteLink } from "@/components/site-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;

function Entry({ paper }: { paper: Paper }) {
  return (
    <li>
      <Card className="relative transition-shadow hover:ring-foreground/30">
        <CardHeader>
          <CardDescription>
            {archiveContent.kindLabels[paper.kind]} · {copy.version(versionNumber(paper))}
          </CardDescription>
          <h2 className="font-heading text-lg leading-snug font-semibold tracking-tight">
            <SiteLink
              href={paperPath(paper)}
              className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {paper.title}
            </SiteLink>
          </h2>
          <CardAction>
            <Badge variant="secondary">{archiveContent.statusLabels[paper.status]}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <p className="line-clamp-3 leading-6">{plainText(paper.abstract)}</p>
          <p className="mt-3 text-muted-foreground">
            {copy.published(firstPublished(paper))}, {copy.updated(lastUpdated(paper))}
          </p>
        </CardContent>
      </Card>
    </li>
  );
}

export function ArchiveIndex({ papers }: { papers: readonly Paper[] }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{archiveContent.title}</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">{archiveContent.intro}</p>
      <p className="mt-2 text-sm">
        <SiteLink href={archiveContent.feed.href} className="text-muted-foreground underline underline-offset-4">
          {archiveContent.feed.label}
        </SiteLink>
      </p>
      <ul className="mt-8 flex flex-col gap-4">
        {papers.map((paper) => (
          <Entry key={paper.slug} paper={paper} />
        ))}
      </ul>
    </>
  );
}
