import type { Color } from "chessops/types";
import { useEffect, useRef } from "react";

import { playContent } from "@/content/play";
import { moveRows } from "@/play/move-rows";

const copy = playContent.game;

type MoveListProps = {
  readonly firstMove: number;
  readonly firstTurn: Color;
  readonly sans: readonly string[];
};

export function MoveList({ firstMove, firstTurn, sans }: MoveListProps) {
  const list = useRef<HTMLOListElement>(null);
  const rows = moveRows(firstMove, firstTurn, sans);

  useEffect(() => {
    const element = list.current;
    if (element !== null) {
      element.scrollTop = element.scrollHeight;
      element.scrollLeft = element.scrollWidth;
    }
  }, [sans.length]);

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{copy.noMoves}</p>;
  }
  return (
    <ol
      ref={list}
      aria-label={copy.movesLabel}
      className="flex gap-x-4 overflow-x-auto text-sm md:block md:max-h-72 md:overflow-y-auto"
    >
      {rows.map((row) => (
        <li key={row.number} className="flex shrink-0 gap-2 md:grid md:grid-cols-[2.5rem_1fr_1fr]">
          <span className="text-muted-foreground tabular-nums">{row.number}.</span>
          <span>{row.white ?? "…"}</span>
          <span>{row.black ?? ""}</span>
        </li>
      ))}
    </ol>
  );
}
