import type { TextContext } from "@/archive/labels";
import {
  type Cell,
  type LimitStrip,
  ratio,
  type Side,
  type StepCell,
  type ThresholdGroup,
  type ThresholdsBlock,
} from "@/archive/thresholds";
import { figure, grouped, percentOf, times } from "@/archive/type-counts";
import { lift, linkedRows, type PairsBlock, type PairRow, rarer } from "@/archive/type-pairs";
import { PaperTextView } from "@/components/archive/paper-text";
import { archiveContent } from "@/content/archive";
import { cn } from "cn";

const copy = archiveContent.thresholds;

export const limitsAnchor = (type: string) => `limits-${type}`;

const sides: readonly Side[] = ["tighter", "looser"];

function TypeName({ name }: { name: string }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] whitespace-nowrap text-foreground">{name}</code>
  );
}

function Share({ count, total, step }: { count: number; total: number; step: StepCell["step"] | undefined }) {
  const moved = step === undefined ? undefined : ratio(step);
  return (
    <span className="mt-0.5 block text-base font-medium tabular-nums">
      {percentOf(count, total)}
      {step !== undefined && !step.sameType ? <sup className="ml-0.5 text-xs">{copy.noFit}</sup> : null}
      {moved === undefined ? null : <span className="block text-xs font-normal text-muted-foreground">{times(moved)}</span>}
    </span>
  );
}

function CellView({ cell, side }: { cell: Cell | undefined; side: Side }) {
  if (cell === undefined) {
    return <li aria-hidden="true" />;
  }
  const heading = <span className="block text-xs text-muted-foreground">{copy.sides[side]}</span>;
  if (cell.kind === "fixed") {
    return (
      <li className="rounded-md p-2 text-muted-foreground">
        {heading}
        <span className="block text-sm">{cell.label}</span>
        <span className="block text-xs">{copy.fixed[cell.limit.status]}</span>
      </li>
    );
  }
  return (
    <li className={cn("rounded-md border p-2", cell.step.sameType ? undefined : "border-dashed")}>
      {heading}
      <span className="block text-sm">{cell.label}</span>
      <Share count={cell.step.stepped} total={cell.step.total} step={cell.step} />
    </li>
  );
}

function counted(strip: LimitStrip): readonly (readonly [Side, StepCell])[] {
  return sides.flatMap((side) => {
    const cell = strip[side];
    return cell?.kind === "counted" ? [[side, cell] as const] : [];
  });
}

type ReasonLine = { readonly label: string; readonly reason: string };

function reasonLines(steps: readonly (readonly [Side, StepCell])[]): readonly ReasonLine[] {
  const lines = steps.flatMap(([side, cell]) =>
    cell.reason === undefined ? [] : [{ label: copy.reason(side, cell.step.sameType), reason: cell.reason, fits: cell.step.sameType }],
  );
  const [first, second] = lines;
  const shared = second !== undefined && first?.reason === second.reason && first.fits && second.fits;
  return shared ? [{ label: copy.reason("both", true), reason: first.reason }] : lines;
}

function Notes({ strip }: { strip: LimitStrip }) {
  const steps = counted(strip);
  const fits = copy.stillFits(steps.filter(([, cell]) => cell.step.sameType).map(([side]) => side));
  const misfits = steps.filter(([, cell]) => !cell.step.sameType).map(([side]) => copy.noLongerFits(side));
  return (
    <ul className="mt-2 space-y-1 text-left text-xs leading-5 text-muted-foreground">
      {[fits, ...misfits].map((line) =>
        line === undefined ? null : (
          <li key={line} className="font-medium text-foreground">
            {line}
          </li>
        ),
      )}
      {reasonLines(steps).map((line) => (
        <li key={line.label}>
          <span className="font-medium text-foreground">{line.label}</span> {line.reason}
        </li>
      ))}
    </ul>
  );
}

function StripView({ strip }: { strip: LimitStrip }) {
  return (
    <div className="mt-3 break-inside-avoid rounded-lg bg-muted/30 p-3">
      <p className="text-sm leading-6">&ldquo;{strip.clause}&rdquo;</p>
      <ol className="mt-2 grid grid-cols-3 gap-2 text-center leading-5">
        <CellView cell={strip.tighter} side="tighter" />
        <li className="rounded-md border-2 border-foreground/70 p-2">
          <span className="block text-xs text-muted-foreground">{copy.sides.published}</span>
          <span className="block text-sm">{strip.label}</span>
          <Share count={strip.published} total={strip.total} step={undefined} />
        </li>
        <CellView cell={strip.looser} side="looser" />
      </ol>
      <Notes strip={strip} />
    </div>
  );
}

function TypeHeading({ type, anchored }: { type: string; anchored: boolean }) {
  return (
    <h4 id={anchored ? limitsAnchor(type) : undefined} className="mt-6 scroll-mt-20 font-medium">
      <TypeName name={type} />
    </h4>
  );
}

function GroupView({ group, first }: { group: ThresholdGroup; first: (type: string) => boolean }) {
  if (group.kind === "limit") {
    const { strip } = group;
    return (
      <div className="mt-8">
        {first(strip.type) ? <TypeHeading type={strip.type} anchored /> : null}
        <StripView strip={strip} />
      </div>
    );
  }
  return (
    <div className="mt-8">
      <p className="font-medium">{copy.edge(group.strips.map((strip) => strip.type))}</p>
      {group.strips.map((strip) => (
        <div key={strip.type}>
          <TypeHeading type={strip.type} anchored={first(strip.type)} />
          <StripView strip={strip} />
        </div>
      ))}
    </div>
  );
}

function firstSeen(groups: readonly ThresholdGroup[]): (group: number, type: string) => boolean {
  const owner = new Map<string, number>();
  groups.forEach((group, at) => {
    for (const strip of group.kind === "edge" ? group.strips : [group.strip]) {
      if (!owner.has(strip.type)) owner.set(strip.type, at);
    }
  });
  return (group, type) => owner.get(type) === group;
}

export function ThresholdsView({ block, context }: { block: ThresholdsBlock; context: TextContext }) {
  const seen = firstSeen(block.groups);
  const shown = block.groups.length;
  const closing = [copy.quiet(block.quiet, shown), copy.notMoved(block.notMoved)];
  return (
    <>
      {block.groups.map((group, at) => (
        <GroupView key={at} group={group} first={(type) => seen(at, type)} />
      ))}
      <p className="mt-8 leading-7">
        {closing[0]}
        {block.closing === undefined ? null : (
          <>
            {" "}
            <PaperTextView text={block.closing} context={context} />
          </>
        )}
        {closing[1] === undefined ? null : ` ${closing[1]}`}
      </p>
    </>
  );
}

function PairRowView({ row }: { row: PairRow }) {
  const { pair } = row;
  return (
    <>
      <tr className={cn("border-t align-top", row.link === undefined ? undefined : "border-b-0")}>
        <td className="py-1.5 pr-4">
          <TypeName name={pair.a} />
          <br />
          <TypeName name={pair.b} />
        </td>
        <td className="py-1.5 pr-4">{percentOf(pair.withBoth, rarer(pair))}</td>
        <td className="py-1.5 pr-4">
          {grouped(pair.withA)}
          <br />
          {grouped(pair.withB)}
        </td>
        <td className="py-1.5 pr-4">{figure(lift(pair))}</td>
      </tr>
      {row.link === undefined ? null : (
        <tr>
          <td colSpan={4} className="pb-2 pr-4 text-xs leading-5 text-muted-foreground">
            <span className="font-medium text-foreground">{copy.linked}</span> {row.link}
          </td>
        </tr>
      )}
    </>
  );
}

export function PairsView({ block, context }: { block: PairsBlock; context: TextContext }) {
  const notes = [copy.more(block.more), copy.linkedRows(linkedRows(block.rows), block.rows.length)];
  return (
    <div className="my-8 break-inside-avoid overflow-x-auto print:overflow-visible">
      <table className="w-full text-left text-sm tabular-nums">
        <caption className="mb-3 caption-top text-left text-sm leading-6 text-muted-foreground">
          <PaperTextView text={block.caption} context={context} /> {notes.filter(Boolean).join(" ")}
        </caption>
        <thead>
          <tr>
            {copy.pairColumns.map((column) => (
              <th key={column} scope="col" className="pr-4 pb-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <PairRowView key={`${row.pair.a} ${row.pair.b}`} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
