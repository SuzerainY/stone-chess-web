import { bibtex } from "@/archive/citation";
import { cellText, formula, isDerived } from "@/archive/derivation";
import { appendixLetter, labels, referenceNumbers } from "@/archive/labels";
import {
  evidencePath,
  paperPath,
  provenancePath,
  versionNumber,
  pageIds,
  type Block,
  type BoardsBlock,
  type Contributions,
  type DerivedCell,
  type CreditGroup,
  type FigureBlock,
  type Paper,
  type PendingBlock,
  type Section,
  type TableBlock,
} from "@/archive/paper";
import { BibtexCopy } from "@/components/archive/bibtex-copy";
import { ChartView } from "@/components/archive/chart-view";
import { MathView } from "@/components/archive/math-view";
import { PaperTextView, referenceAnchor, type TextContext } from "@/components/archive/paper-text";
import { ShareMenu, type SharePdf } from "@/components/archive/share-menu";
import { SiteLink } from "@/components/site-link";
import { sideToMove, StaticBoard } from "@/components/static-board";
import { Badge } from "@/components/ui/badge";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;
const quietLink = "text-muted-foreground underline underline-offset-4 hover:text-foreground";

type BlockProps<B> = { readonly block: B; readonly paper: Paper; readonly context: TextContext };

function Evidence({ paper, block }: { paper: Paper; block: FigureBlock | TableBlock }) {
  const licence = paper.evidence.find((entry) => entry.set === block.source.set)?.licence;
  return (
    <p className="mt-2 text-xs text-muted-foreground">
      <SiteLink href={provenancePath(paper, block.source)} className={quietLink}>
        {copy.evidence}
      </SiteLink>
      {" · "}
      <SiteLink href={evidencePath(paper, block.source)} className={quietLink}>
        {block.source.file}
      </SiteLink>
      {licence === undefined ? null : ` · ${copy.evidenceLicence(licence)}`}
    </p>
  );
}

function Caption({ block, context }: { block: FigureBlock | TableBlock; context: TextContext }) {
  return (
    <>
      <span className="font-medium text-foreground">{context.labels.get(block.id)}.</span>{" "}
      <PaperTextView text={block.caption} context={context} />
    </>
  );
}

function FigureView({ block, paper, context }: BlockProps<FigureBlock>) {
  return (
    <figure id={block.id} className="my-8 scroll-mt-20 break-inside-avoid">
      <ChartView chart={block.chart} title={context.labels.get(block.id) ?? block.id} numbersLabel={copy.numbers} />
      <figcaption className="mt-3 text-sm leading-6 text-muted-foreground">
        <Caption block={block} context={context} />
      </figcaption>
      <Evidence paper={paper} block={block} />
    </figure>
  );
}

function Derivations({ cells }: { cells: readonly DerivedCell[] }) {
  return cells.length === 0 ? null : (
    <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground tabular-nums">
      {cells.map((cell) => (
        <li key={cell.value}>{copy.derivation(cell.derivation.label, formula(cell.derivation), cell.value)}</li>
      ))}
    </ul>
  );
}

function TableView({ block, paper, context }: BlockProps<TableBlock>) {
  return (
    <div id={block.id} className="my-8 scroll-mt-20 break-inside-avoid overflow-x-auto print:overflow-visible">
      <table className="w-full text-left text-sm tabular-nums">
        <caption className="mb-3 caption-top text-left text-sm leading-6 text-muted-foreground">
          <Caption block={block} context={context} />
        </caption>
        <thead>
          <tr>
            {block.columns.map((column) => (
              <th key={column} scope="col" className="pr-4 pb-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((cells) => (
            <tr key={cells.map(cellText).join("|")} className="border-t">
              {cells.map((cell, index) => (
                <td key={index} className="py-1.5 pr-4">
                  {cellText(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Derivations cells={block.rows.flat().filter(isDerived)} />
      <Evidence paper={paper} block={block} />
    </div>
  );
}

function PendingView({ block, context }: Omit<BlockProps<PendingBlock>, "paper">) {
  return (
    <aside className="my-6 break-inside-avoid rounded-xl border border-dashed p-5 text-sm leading-6">
      <p className="font-medium">{copy.pending}</p>
      <p className="mt-2 text-muted-foreground">
        <PaperTextView text={block.what} context={context} />
      </p>
      <p className="mt-2 text-muted-foreground">
        <span className="font-medium text-foreground">{copy.rule(block.ruleFixed)}: </span>
        <PaperTextView text={block.rule} context={context} />
      </p>
    </aside>
  );
}

function BoardsView({ block, context }: Omit<BlockProps<BoardsBlock>, "paper">) {
  return (
    <figure className="my-8">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-6">
        {block.boards.map((board) => (
          <li key={board.name} className="break-inside-avoid">
            <StaticBoard fen={board.fen} label={copy.board(board.name, sideToMove(board.fen))} />
            <h3 className="mt-3 font-medium">{board.name}</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              <PaperTextView text={board.text} context={context} />
            </p>
          </li>
        ))}
      </ul>
      <figcaption className="mt-4 text-sm leading-6 text-muted-foreground">
        <PaperTextView text={block.note} context={context} />
      </figcaption>
    </figure>
  );
}

function BlockView({ block, paper, context }: BlockProps<Block>) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className="mt-4 leading-7">
          <PaperTextView text={block.text} context={context} />
        </p>
      );
    case "list":
      return (
        <ul className="mt-4 list-disc space-y-2 pl-6 leading-7">
          {block.items.map((item, index) => (
            <li key={index}>
              <PaperTextView text={item} context={context} />
            </li>
          ))}
        </ul>
      );
    case "equation":
      return <MathView node={block.math} display="block" />;
    case "figure":
      return <FigureView block={block} paper={paper} context={context} />;
    case "table":
      return <TableView block={block} paper={paper} context={context} />;
    case "boards":
      return <BoardsView block={block} context={context} />;
    case "pending":
      return <PendingView block={block} context={context} />;
  }
}

function Byline({ paper }: { paper: Paper }) {
  const parts = [
    paper.authors,
    copy.version(versionNumber(paper)),
    archiveContent.dateline(paper),
    paper.license === undefined ? undefined : copy.licence(paper.license),
  ];
  return (
    <p className="mt-3 text-sm text-muted-foreground">{parts.filter((part) => part !== undefined).join(" · ")}</p>
  );
}

function CreditGroupView({ group }: { group: CreditGroup }) {
  return (
    <>
      <h3 className="mt-5 font-medium">{group.context}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-sm leading-6">
        {group.agents.map((agent) => (
          <li key={agent.name}>{copy.agent(agent)}</li>
        ))}
      </ul>
      <ul className="mt-3 space-y-2 text-sm leading-6">
        {group.credits.map((credit) => (
          <li key={credit.by.join()}>
            <span className="font-medium">{copy.credited(credit.by)}</span>
            <ul className="mt-1 list-disc pl-6 text-muted-foreground">
              {credit.work.map((work) => (
                <li key={work}>{work}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}

function ContributionsView({ contributions, context }: { contributions: Contributions; context: TextContext }) {
  return (
    <>
      <p className="mt-4 leading-7">
        <span className="font-medium">{copy.accountable(contributions.accountable)}</span>{" "}
        {contributions.accountable.statement}
      </p>
      <p className="mt-3 leading-7">
        <PaperTextView text={contributions.disclosure} context={context} />
      </p>
      {contributions.groups.map((group) => (
        <CreditGroupView key={group.context} group={group} />
      ))}
    </>
  );
}

function References({ paper }: { paper: Paper }) {
  return (
    <ol className="mt-4 list-decimal space-y-2 pl-6 text-sm leading-6">
      {paper.references.map((reference) => (
        <li key={reference.id} id={referenceAnchor(reference.id)} className="scroll-mt-20">
          {reference.authors}.{" "}
          <SiteLink href={reference.href} className={quietLink}>
            {reference.title}
          </SiteLink>
          , {copy.accessed(reference.accessed)}.
        </li>
      ))}
    </ol>
  );
}

function Versions({ paper }: { paper: Paper }) {
  const history = copy.history(paper.slug);
  return (
    <>
      <ol className="mt-4 space-y-2 text-sm leading-6">
        {paper.versions.map((version, index) => (
          <li key={version.date + version.summary}>
            <span className="font-medium">
              {copy.version(index + 1)}, {version.date}.
            </span>{" "}
            <span className="text-muted-foreground">{version.summary}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm">
        <SiteLink href={history.href} className={quietLink}>
          {history.label}
        </SiteLink>
      </p>
    </>
  );
}

const sectionHeading = "mt-12 scroll-mt-20 text-xl font-semibold tracking-tight";

type SectionProps = { section: Section; heading: string; paper: Paper; context: TextContext };

function SectionView({ section, heading, paper, context }: SectionProps) {
  return (
    <section aria-labelledby={section.id}>
      <h2 id={section.id} className={sectionHeading}>
        {heading} {section.title}
      </h2>
      {section.blocks.map((block, index) => (
        <BlockView key={index} block={block} paper={paper} context={context} />
      ))}
    </section>
  );
}

function StatusBadge({ paper }: { paper: Paper }) {
  return archiveContent.statusNotices[paper.status] === undefined ? null : (
    <Badge variant="outline">{archiveContent.statusLabels[paper.status]}</Badge>
  );
}

function StatusNotice({ paper }: { paper: Paper }) {
  const notice = archiveContent.statusNotices[paper.status];
  return notice === undefined ? null : (
    <p role="note" className="mt-3 font-medium">
      {notice}
    </p>
  );
}

type ShareProps = { readonly paper: Paper; readonly url: string; readonly pdf: SharePdf | undefined };

function Share({ paper, url, pdf }: ShareProps) {
  const labels = {
    share: copy.share,
    copyLink: copy.copyLink,
    downloadPdf: copy.downloadPdf,
    copied: copy.linkCopied(paper.authors ?? archiveContent.author, paper.license),
    notCopied: copy.linkNotCopied(url),
  };
  return <ShareMenu url={url} pdf={pdf} labels={labels} />;
}

function PaperHeading({ paper, url, pdf }: ShareProps) {
  return (
    <>
      <p className="text-sm font-medium text-muted-foreground">
        {archiveContent.kindLabels[paper.kind]} · {archiveContent.statusLabels[paper.status]}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{paper.title}</h1>
        <StatusBadge paper={paper} />
      </div>
      <Byline paper={paper} />
      <p className="mt-1 hidden text-sm text-muted-foreground print:block">{copy.onlineAt(url)}</p>
      <Share paper={paper} url={url} pdf={pdf} />
    </>
  );
}

type PaperViewProps = { readonly paper: Paper; readonly siteUrl: string; readonly pdf: SharePdf | undefined };

export function PaperView({ paper, siteUrl, pdf }: PaperViewProps) {
  const context: TextContext = { labels: labels(paper), citations: referenceNumbers(paper) };
  return (
    <article className="max-w-3xl print:max-w-none">
      <PaperHeading paper={paper} url={`${siteUrl}${paperPath(paper)}`} pdf={pdf} />
      <section aria-labelledby={pageIds.abstract} className="mt-8 rounded-xl border bg-muted/40 p-6">
        <h2 id={pageIds.abstract} className="font-semibold tracking-tight">
          {copy.abstract}
        </h2>
        <StatusNotice paper={paper} />
        <p className="mt-3 leading-7">
          <PaperTextView text={paper.abstract} context={context} />
        </p>
        {paper.findings.length === 0 ? null : (
          <ol className="mt-4 list-decimal space-y-2 pl-6 leading-7">
            {paper.findings.map((finding, index) => (
              <li key={index}>
                <PaperTextView text={finding} context={context} />
              </li>
            ))}
          </ol>
        )}
        {paper.outlook === undefined ? null : (
          <p className="mt-4 leading-7">
            <PaperTextView text={paper.outlook} context={context} />
          </p>
        )}
      </section>
      {paper.sections.map((section, index) => (
        <SectionView key={section.id} section={section} heading={`${index + 1}.`} paper={paper} context={context} />
      ))}
      {paper.contributions === undefined ? null : (
        <section aria-labelledby={pageIds.contributions}>
          <h2 id={pageIds.contributions} className={sectionHeading}>
            {copy.contributions}
          </h2>
          <ContributionsView contributions={paper.contributions} context={context} />
        </section>
      )}
      <section aria-labelledby={pageIds.references}>
        <h2 id={pageIds.references} className={sectionHeading}>
          {copy.references}
        </h2>
        <References paper={paper} />
      </section>
      {paper.appendices.map((section, index) => (
        <SectionView
          key={section.id}
          section={section}
          heading={copy.appendix(appendixLetter(index))}
          paper={paper}
          context={context}
        />
      ))}
      <section aria-labelledby={pageIds.versions}>
        <h2 id={pageIds.versions} className={sectionHeading}>
          {copy.versions}
        </h2>
        <Versions paper={paper} />
      </section>
      <section aria-labelledby={pageIds.cite}>
        <h2 id={pageIds.cite} className={sectionHeading}>
          {copy.cite}
        </h2>
        <BibtexCopy bibtex={bibtex(paper, siteUrl, archiveContent.statusNotices[paper.status])} copyLabel={copy.copy} copiedLabel={copy.copied} />
      </section>
    </article>
  );
}
