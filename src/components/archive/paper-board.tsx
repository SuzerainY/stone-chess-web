import { useId, type ReactNode } from "react";

import { sideToMove, type BoardData } from "@/archive/board";
import { keyText, MarkKey } from "@/components/board-marks";
import { StaticBoard } from "@/components/static-board";
import { archiveContent } from "@/content/archive";
import { cn } from "cn";

const copy = archiveContent.labels;

export type BoardSize = "full" | "small";

const sizeText: Readonly<Record<BoardSize, { title: string; toMove: string; caption: string }>> = {
  full: { title: "text-base leading-6", toMove: "text-sm", caption: "text-sm leading-6" },
  small: { title: "text-xs leading-5", toMove: "text-xs leading-5", caption: "text-xs leading-5" },
};

type PaperBoardProps = {
  readonly board: BoardData;
  readonly label: string;
  readonly title?: ReactNode;
  readonly caption?: ReactNode;
  readonly beside?: boolean;
  readonly size?: BoardSize;
};

export function PaperBoard({ board, label, title, caption, beside = false, size = "full" }: PaperBoardProps) {
  const text = sizeText[size];
  const ids = `board${useId().replaceAll(/[^A-Za-z0-9]/g, "")}`;
  const key = board.key ?? [];
  const side = sideToMove(board.fen);
  return (
    <div className={cn(beside && "sm:grid sm:grid-cols-2 sm:items-start sm:gap-x-6")}>
      <div>
        {title === undefined ? null : <p className={cn("text-left font-medium text-foreground hyphens-manual", text.title)}>{title}</p>}
        <p className={cn("mb-2 text-muted-foreground", text.toMove)}>{copy.toMove(side)}</p>
        <StaticBoard board={board} label={[label, keyText(key, copy.marks)].filter(Boolean).join(" ")} ids={ids} />
        <MarkKey entries={key} names={copy.marks} />
      </div>
      {caption === undefined ? null : (
        <div className={cn("mt-3 text-left text-muted-foreground hyphens-manual", text.caption, beside && "sm:mt-0")}>
          {caption}
        </div>
      )}
    </div>
  );
}
