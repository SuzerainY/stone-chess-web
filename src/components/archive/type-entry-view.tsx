import type { TextContext } from "@/archive/labels";
import type { PaperText } from "@/archive/paper";
import {
  boardLabel,
  boardMarks,
  type ContextTypesBlock,
  type TypeBitsBlock,
  type TypeBoard,
  type TypeEntryBlock,
  shownNotes,
} from "@/archive/type-entry";
import { listText, type ListedType, type TypeNote } from "@/archive/type-list";
import { partItems } from "@/archive/type-proof";
import { PaperTextView } from "@/components/archive/paper-text";
import { legendRows, legendText, MarkLegend } from "@/components/board-marks";
import { SiteLink } from "@/components/site-link";
import { sideToMove, StaticBoard } from "@/components/static-board";
import { archiveContent } from "@/content/archive";
import { cn } from "cn";

const copy = archiveContent.types;

export const typeAnchor = (name: string) => `type-${name}`;

function boardIds(board: TypeBoard): string {
  return boardLabel(board).replaceAll(/[^a-z0-9]+/g, "-");
}

function TypeName({ name }: { name: string }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] whitespace-nowrap text-foreground">{name}</code>
  );
}

function Names({ names }: { names: readonly string[] }) {
  return names.length === 0 ? (
    <>{copy.none}</>
  ) : (
    <>
      {names.map((name, at) => (
        <span key={name}>
          {at === 0 ? null : ", "}
          <TypeName name={name} />
        </span>
      ))}
    </>
  );
}

function ProofView({ board }: { board: TypeBoard }) {
  return board.proof === undefined ? null : (
    <div className="mt-2">
      <p className="font-medium text-foreground">{copy.proof}</p>
      <ul className="mt-1 space-y-1.5 text-xs leading-5 wrap-anywhere">
        {board.proof.map((part, at) => (
          <li key={at}>
            {part.side === undefined ? null : <span className="font-medium text-foreground">{part.side}:</span>}
            <ul className="list-disc pl-4">
              {partItems(part).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

function detailOf(board: TypeBoard): string | undefined {
  return board.role === "near-miss" ? board.fails : board.branch;
}

type BoardViewProps = {
  readonly board: TypeBoard;
  readonly context: readonly string[];
  readonly beside: boolean;
  readonly caption: PaperText | undefined;
  readonly textContext: TextContext;
};

function TypeBoardView({ board, context, beside, caption, textContext }: BoardViewProps) {
  const side = sideToMove(board.fen);
  const marks = boardMarks(board);
  const rows = marks === undefined ? [] : legendRows(marks, copy.marks, copy.arrowRole, (role) => copy.roleName(board.type, role));
  const role = copy.boardRole(board.role, detailOf(board));
  const others = board.types.filter((name) => name !== board.type && !context.includes(name));
  const label = [copy.typeBoard(board.type, role, side), legendText(rows)].filter(Boolean).join(" ");
  return (
    <li className={cn("break-inside-avoid", beside && "sm:grid sm:grid-cols-2 sm:items-start sm:gap-x-6")}>
      <div>
        <h4 className="text-left text-base leading-6 font-medium hyphens-manual">{role}</h4>
        <p className="mb-2 text-sm text-muted-foreground">{archiveContent.labels.toMove(side)}</p>
        <StaticBoard
          fen={board.fen}
          lastMove={board.lastMove}
          label={label}
          marked={marks === undefined ? undefined : { marks, ids: boardIds(board) }}
          coordinates
        />
        <MarkLegend rows={rows} />
      </div>
      <div className={cn("mt-3 text-left text-sm leading-6 text-muted-foreground hyphens-manual", beside && "sm:mt-0")}>
        {caption === undefined ? null : (
          <p className="mb-2 text-foreground">
            <PaperTextView text={caption} context={textContext} />
          </p>
        )}
        <p>
          {copy.context}: <Names names={board.types.filter((name) => context.includes(name))} />
        </p>
        <p>
          {copy.alsoHas}: <Names names={others} />
        </p>
        <ProofView board={board} />
        <p className="mt-2 text-xs">{copy.drawn(board.game)}</p>
      </div>
    </li>
  );
}

function boardColumns(boards: number): string {
  if (boards === 1) return "grid-cols-1";
  return boards === 2 ? "grid-cols-1 sm:grid-cols-2 sm:gap-x-6" : "grid-cols-1 sm:grid-cols-3 sm:gap-x-6";
}

type RuleProps = {
  readonly type: ListedType;
  readonly notes: readonly TypeNote[];
  readonly context: TextContext;
  readonly inline: boolean;
};

function RuleView({ type, notes, context, inline }: RuleProps) {
  return (
    <div className={inline ? undefined : "mt-3 leading-7"}>
      <p>
        {inline ? null : <span className="font-medium">{copy.rule}: </span>}
        <PaperTextView text={listText(type.rule.text)} context={context} />
      </p>
      {type.rule.items.length === 0 ? null : (
        <ul className="mt-1 list-disc space-y-1 pl-6">
          {type.rule.items.map((item) => (
            <li key={item}>
              <PaperTextView text={listText(item)} context={context} />
            </li>
          ))}
        </ul>
      )}
      {notes.map((note) => (
        <p key={note.label} className="mt-2">
          <span className="font-medium">{note.label}:</span> <PaperTextView text={listText(note.text)} context={context} />
        </p>
      ))}
    </div>
  );
}

export function TypeEntryView({ block, context }: { block: TypeEntryBlock; context: TextContext }) {
  const { type, boards, limits } = block;
  return (
    <article id={typeAnchor(type.name)} className="mt-10 scroll-mt-20">
      <h3 className="text-lg font-semibold">
        <TypeName name={type.name} />
      </h3>
      <p className="mt-3 leading-7">{type.sentence}</p>
      <RuleView type={type} notes={block.notes} context={context} inline={false} />
      {limits === undefined ? null : (
        <p className="mt-3 leading-7">
          <span className="font-medium">{copy.doesNotCapture}:</span> <PaperTextView text={limits} context={context} />
        </p>
      )}
      <ul className={cn("mt-6 grid gap-x-4 gap-y-8", boardColumns(boards.length))}>
        {boards.map((board) => (
          <TypeBoardView
            key={boardLabel(board)}
            board={board}
            context={block.contextNames}
            beside={boards.length === 1}
            caption={board.role === "near-miss" ? block.nearMissCaption : undefined}
            textContext={context}
          />
        ))}
      </ul>
    </article>
  );
}

export function ContextTypesView({ block, context }: { block: ContextTypesBlock; context: TextContext }) {
  const names = block.types.map((type) => type.name);
  return (
    <div className="my-8">
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {copy.contextColumns.map((column) => (
                <th key={column} scope="col" className="pr-4 pb-2 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.types.map((type) => (
              <tr key={type.name} id={typeAnchor(type.name)} className="scroll-mt-20 border-t align-top">
                <td className="py-1.5 pr-4">
                  <TypeName name={type.name} />
                </td>
                <td className="py-1.5 pr-4">{type.sentence}</td>
                <td className="py-1.5 pr-4">
                  <RuleView type={type} notes={shownNotes(type, block.hiddenNotes)} context={context} inline />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
        {block.boards.map((board) => (
          <li
            key={boardLabel(board)}
            className="break-inside-avoid text-left text-xs leading-5 text-muted-foreground hyphens-manual"
          >
            <p className="font-medium text-foreground">
              <TypeName name={board.type} />
            </p>
            <p className="mb-2">{archiveContent.labels.toMove(sideToMove(board.fen))}</p>
            <StaticBoard
              fen={board.fen}
              lastMove={board.lastMove}
              label={copy.typeBoard(board.type, copy.boardRole(board.role, undefined), sideToMove(board.fen))}
              coordinates
            />
            <p className="mt-2">
              {copy.context}: <Names names={board.types.filter((name) => names.includes(name))} />
            </p>
            <ProofView board={board} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TypeBitsView({ block }: { block: TypeBitsBlock }) {
  return (
    <div className="my-8 overflow-x-auto print:overflow-visible">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {copy.bitColumns.map((column) => (
              <th key={column} scope="col" className="pr-4 pb-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.types.map((type) => (
            <tr key={type.name} className="border-t align-top">
              <td className="py-1 pr-4 tabular-nums">{type.bit}</td>
              <td className="py-1 pr-4">
                <SiteLink href={`#${typeAnchor(type.name)}`}>
                  <TypeName name={type.name} />
                </SiteLink>
              </td>
              <td className="py-1 pr-4">{type.family}</td>
              <td className="py-1 pr-4">{type.context ? copy.contextMark : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
