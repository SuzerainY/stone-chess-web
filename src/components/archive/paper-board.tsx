import { useId, type ReactNode } from "react";

import { sideToMove, type BoardData } from "@/archive/board";
import { keyText, MarkKey } from "@/components/board-marks";
import { StaticBoard } from "@/components/static-board";
import { archiveContent } from "@/content/archive";
import { cn } from "cn";

const copy = archiveContent.labels;

type PaperBoardProps = {
  readonly board: BoardData;
  readonly label: string;
  readonly title?: ReactNode;
  readonly caption?: ReactNode;
  readonly beside?: boolean;
};

export function PaperBoard({ board, label, title, caption, beside = false }: PaperBoardProps) {
  const ids = `board${useId().replaceAll(/[^A-Za-z0-9]/g, "")}`;
  const key = board.key ?? [];
  const side = sideToMove(board.fen);
  return (
    <div className={cn(beside && "sm:grid sm:grid-cols-2 sm:items-start sm:gap-x-6")}>
      <div>
        {title === undefined ? null : <p className="text-left text-base leading-6 font-medium hyphens-manual">{title}</p>}
        <p className="mb-2 text-sm text-muted-foreground">{copy.toMove(side)}</p>
        <StaticBoard board={board} label={[label, keyText(key, copy.marks)].filter(Boolean).join(" ")} ids={ids} />
        <MarkKey entries={key} names={copy.marks} />
      </div>
      {caption === undefined ? null : (
        <div className={cn("mt-3 text-left text-sm leading-6 text-muted-foreground hyphens-manual", beside && "sm:mt-0")}>
          {caption}
        </div>
      )}
    </div>
  );
}
