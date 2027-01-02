import { sideToMove } from "@/archive/board";
import { bibtex, type CitationLead } from "@/archive/citation";
import { cellText, formula, isDerived } from "@/archive/derivation";
import { appendixLetter, textContext, type TextContext } from "@/archive/labels";
import {
  evidencePath,
  paperPath,
  provenancePath,
  revisionNumber,
  seriesPath,
  pageIds,
  type Block,
  type BoardsBlock,
  type BoardScore,
  type Contributions,
  type DerivedCell,
  type EvidenceRef,
  type ExampleBoard,
  type CreditGroup,
  type FigureBlock,
  type Paper,
  type PaperText,
  type PendingBlock,
  type Section,
  type TableBlock,
} from "@/archive/paper";
import { BibtexCopy } from "@/components/archive/bibtex-copy";
import { ChartView } from "@/components/archive/chart-view";
import { MathView } from "@/components/archive/math-view";
import { PaperAbstract } from "@/components/archive/paper-abstract";
import { PaperBoard } from "@/components/archive/paper-board";
import { PaperShare } from "@/components/archive/paper-share";
import { PaperTextView, referenceAnchor } from "@/components/archive/paper-text";
import type { SharePdf } from "@/components/archive/share-menu";
import { StatusBadge } from "@/components/archive/status-badge";
import { PairsView, ThresholdsView } from "@/components/archive/thresholds-view";
import { ContextTypesView, TypeBitsView, TypeEntryView } from "@/components/archive/type-entry-view";
import { SiteLink } from "@/components/site-link";
import { archiveContent } from "@/content/archive";
import { cn } from "cn"

const copy = archiveContent.labels;
const quietLink = "text-muted-foreground underline underline-offset-4 hover:text-foreground";

type BlockProps<B> = { readonly block: B; readonly paper: Paper; readonly context: TextContext };

function Evidence({ paper, source }: { paper: Paper; source: EvidenceRef }) {
  const licence = paper.evidence.find((entry) => entry.set === source.set)?.licence;
  return (
    <p className="mt-2 text-left text-xs text-muted-foreground">
      <SiteLink href={provenancePath(paper, source)} className={quietLink}>
        {copy.evidence}
      </SiteLink>
      {" · "}
      <SiteLink href={evidencePath(paper, source)} className={quietLink}>
        {source.file}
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
      <figcaption className="mb-3 text-sm leading-6 text-muted-foreground">
        <Caption block={block} context={context} />
      </figcaption>
      <ChartView chart={block.chart} title={context.labels.get(block.id) ?? block.id} numbersLabel={copy.numbers} />
      <Evidence paper={paper} source={block.source} />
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
        <caption className="mb-3 caption-top text-justify hyphens-auto text-sm leading-6 text-muted-foreground">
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
      <Evidence paper={paper} source={block.source} />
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

function boardColumns(boards: number): string {
  if (boards === 1) return "grid-cols-1";
  if (boards === 2) return "grid-cols-2 sm:gap-x-6";
  return boards === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 sm:gap-x-6";
}

function BoardScoresView({ scores, context }: { scores: readonly BoardScore[]; context: TextContext }) {
  return (
    <dl className="mt-2">
      {scores.map((row) => (
        <div key={row.search}>
          <dt>{row.search}</dt>
          <dd className="font-medium text-foreground tabular-nums">
            <PaperTextView text={row.score} context={context} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function BoardView({ board, context, beside }: { board: ExampleBoard; context: TextContext; beside: boolean }) {
  return (
    <li className="break-inside-avoid">
      <PaperBoard
        board={board}
        label={copy.board(board.name, sideToMove(board.fen))}
        title={board.name}
        beside={beside}
        caption={
          <>
            {board.scores && <BoardScoresView scores={board.scores} context={context} />}
            <p className="mt-1">
              <PaperTextView text={board.text} context={context} />
            </p>
          </>
        }
      />
    </li>
  );
}

function BoardsView({ block, context }: Omit<BlockProps<BoardsBlock>, "paper">) {
  const { boards, note } = block;
  return (
    <figure className="my-8 break-inside-avoid">
      <figcaption className="mb-4 text-sm leading-6 text-muted-foreground">
        <PaperTextView text={note} context={context} />
      </figcaption>
      <ul className={cn("grid gap-x-4 gap-y-6", boardColumns(boards.length))}>
        {boards.map((board) => (
          <BoardView key={board.name} board={board} context={context} beside={boards.length === 1} />
        ))}
      </ul>
    </figure>
  );
}

function ListView({ items, numbered, context }: { items: readonly PaperText[]; numbered: boolean; context: TextContext }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className={cn("mt-4 space-y-2 pl-6 leading-7", numbered ? "list-decimal" : "list-disc")}>
      {items.map((item, index) => (
        <li key={index}>
          <PaperTextView text={item} context={context} />
        </li>
      ))}
    </List>
  );
}

function CodeView({ lines }: { lines: readonly string[] }) {
  return (
    <pre className="mt-4 overflow-x-auto rounded-md bg-muted px-4 py-3 font-mono text-[0.85rem] leading-6 print:whitespace-pre-wrap print:break-all">
      {lines.join("\n")}
    </pre>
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
      return <ListView items={block.items} numbered={block.numbered === true} context={context} />;
    case "code":
      return <CodeView lines={block.lines} />;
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
    case "type-entry":
      return (
        <>
          <TypeEntryView block={block} context={context} />
          {block.source === undefined ? null : <Evidence paper={paper} source={block.source} />}
        </>
      );
    case "context-types":
      return (
        <>
          <ContextTypesView block={block} context={context} />
          {block.source === undefined ? null : <Evidence paper={paper} source={block.source} />}
        </>
      );
    case "type-bits":
      return <TypeBitsView block={block} />;
    case "thresholds":
      return (
        <>
          <ThresholdsView block={block} context={context} />
          {block.evidence === undefined ? null : (
            <>
              <Evidence paper={paper} source={block.evidence.steps} />
              <Evidence paper={paper} source={block.evidence.limits} />
            </>
          )}
        </>
      );
    case "type-pairs":
      return (
        <>
          <PairsView block={block} context={context} />
          <Evidence paper={paper} source={block.source} />
        </>
      );
  }
}

function Byline({ paper }: { paper: Paper }) {
  const parts = [
    paper.authors,
    copy.revision(revisionNumber(paper)),
    archiveContent.dateline(paper),
    paper.license === undefined ? undefined : copy.licence(paper.license),
  ];
  return (
    <p className="mt-3 text-left text-sm text-muted-foreground">{parts.filter((part) => part !== undefined).join(" · ")}</p>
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
      {group.runs === undefined ? null : (
        <>
          <p className="mt-3 text-sm font-medium print:break-after-avoid">{copy.runsLabel}</p>
          <ul className="mt-1 list-disc space-y-1 pl-6 text-sm leading-6 text-muted-foreground">
            {group.runs.map((run) => (
              <li key={run.work}>{copy.run(run)}</li>
            ))}
          </ul>
        </>
      )}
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

function Revisions({ paper }: { paper: Paper }) {
  const history = copy.history(paper.slug);
  return (
    <>
      <ol className="mt-4 space-y-2 text-sm leading-6">
        {paper.revisions.map((revision, index) => (
          <li key={revision.date + revision.summary}>
            <span className="font-medium">
              {copy.revision(index + 1)}, {revision.date}.
            </span>{" "}
            <span className="text-muted-foreground">{revision.summary}</span>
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

const subsectionHeading = "mt-10 scroll-mt-20 text-lg font-semibold tracking-tight";

type SectionProps = { section: Section; heading: string; number: string; paper: Paper; context: TextContext };

function SectionView({ section, heading, number, paper, context }: SectionProps) {
  return (
    <section aria-labelledby={section.id}>
      <h2 id={section.id} className={sectionHeading}>
        {heading} {section.title}
      </h2>
      {section.blocks.map((block, index) => (
        <BlockView key={index} block={block} paper={paper} context={context} />
      ))}
      {(section.subsections ?? []).map((sub, at) => (
        <section key={sub.id} aria-labelledby={sub.id}>
          <h3 id={sub.id} className={subsectionHeading}>
            {number}.{at + 1} {sub.title}
          </h3>
          {sub.blocks.map((block, index) => (
            <BlockView key={index} block={block} paper={paper} context={context} />
          ))}
        </section>
      ))}
    </section>
  );
}

const citationLead = (paper: Paper): CitationLead => ({
  title: archiveContent.namedTitle(paper),
  statusNotice: archiveContent.statusNotices[paper.status],
});

function PrintedAddresses({ paper, url, siteUrl }: { paper: Paper; url: string; siteUrl: string }) {
  return (
    <div className="mt-1 hidden text-sm text-muted-foreground print:block">
      <p>{copy.onlineAt(url)}</p>
      {paper.edition === undefined ? null : (
        <p>{copy.newestEditionAt(`${siteUrl}${seriesPath(paper.edition.series)}`)}</p>
      )}
    </div>
  );
}

function EditionLine({ paper }: { paper: Paper }) {
  const line = archiveContent.editionLine(paper.edition);
  return line === undefined ? null : <p className="mt-1 text-lg text-muted-foreground">{line}</p>;
}

type HeadingProps = { readonly paper: Paper; readonly url: string; readonly siteUrl: string; readonly pdf: SharePdf | undefined };

function PaperHeading({ paper, url, siteUrl, pdf }: HeadingProps) {
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        {archiveContent.paperLabel}
        <StatusBadge paper={paper} />
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{paper.title}</h1>
      <EditionLine paper={paper} />
      <Byline paper={paper} />
      <PrintedAddresses paper={paper} url={url} siteUrl={siteUrl} />
      <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
        <PaperShare paper={paper} url={url} pdf={pdf} />
      </div>
    </>
  );
}

type PaperViewProps = { readonly paper: Paper; readonly siteUrl: string; readonly pdf: SharePdf | undefined };

export function PaperView({ paper, siteUrl, pdf }: PaperViewProps) {
  const context = textContext(paper, "");
  return (
    <article className="passages max-w-3xl min-w-0 print:max-w-none">
      <PaperHeading siteUrl={siteUrl} paper={paper} url={`${siteUrl}${paperPath(paper)}`} pdf={pdf} />
      <section aria-labelledby={pageIds.abstract} className="mt-8 rounded-xl border bg-muted/40 p-6">
        <h2 id={pageIds.abstract} className="font-semibold tracking-tight">
          {copy.abstract}
        </h2>
        <PaperAbstract paper={paper} context={context} />
      </section>
      {paper.sections.map((section, index) => (
        <SectionView
          key={section.id}
          section={section}
          heading={`${index + 1}.`}
          number={`${index + 1}`}
          paper={paper}
          context={context}
        />
      ))}
      {paper.contributions === undefined ? null : (
        <section aria-labelledby={pageIds.contributions}>
          <h2 id={pageIds.contributions} className={sectionHeading}>
            {copy.contributions}
          </h2>
          <ContributionsView contributions={paper.contributions} context={context} />
        </section>
      )}
      {paper.references.length === 0 ? null : (
        <section aria-labelledby={pageIds.references}>
          <h2 id={pageIds.references} className={sectionHeading}>
            {copy.references}
          </h2>
          <References paper={paper} />
        </section>
      )}
      {paper.appendices.map((section, index) => (
        <SectionView
          key={section.id}
          section={section}
          heading={copy.appendix(appendixLetter(index))}
          number={appendixLetter(index)}
          paper={paper}
          context={context}
        />
      ))}
      <section aria-labelledby={pageIds.revisions}>
        <h2 id={pageIds.revisions} className={sectionHeading}>
          {copy.revisions}
        </h2>
        <Revisions paper={paper} />
      </section>
      <section aria-labelledby={pageIds.cite}>
        <h2 id={pageIds.cite} className={sectionHeading}>
          {copy.cite}
        </h2>
        <BibtexCopy bibtex={bibtex(paper, siteUrl, citationLead(paper))} copyLabel={copy.copy} copiedLabel={copy.copied} />
      </section>
    </article>
  );
}
