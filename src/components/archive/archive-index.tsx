import { plainText } from "@/archive/citation";
import { firstPublished, lastUpdated, paperPath, versionNumber, type Paper } from "@/archive/paper";
import { SiteLink } from "@/components/site-link";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;

function Entry({ paper }: { paper: Paper }) {
  return (
    <li className="border-t py-6">
      <p className="text-sm text-muted-foreground">
        {archiveContent.kindLabels[paper.kind]} · {archiveContent.statusLabels[paper.status]} ·{" "}
        {copy.version(versionNumber(paper))}
      </p>
      <h2 className="mt-1 text-xl font-semibold tracking-tight">
        <SiteLink href={paperPath(paper)} className="underline-offset-4 hover:underline">
          {paper.title}
        </SiteLink>
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {copy.published(firstPublished(paper))}, {copy.updated(lastUpdated(paper))}
      </p>
      <p className="mt-3 max-w-3xl leading-7">{plainText(paper.abstract)}</p>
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
      <ul className="mt-8">
        {papers.map((paper) => (
          <Entry key={paper.slug} paper={paper} />
        ))}
      </ul>
    </>
  );
}
