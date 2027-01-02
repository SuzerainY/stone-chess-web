import { useEffect, useRef, type RefObject } from "react";

import type { AnalysisView } from "@/analyze/controller";
import { currentLine } from "@/analyze/current-line";
import { showMove } from "@/components/move-scroll";
import { analyzeContent } from "@/content/analyze";
import { nodesAlong, type Path } from "@/game/tree";
import { moveRows } from "@/play/move-rows";

const copy = analyzeContent.moves;

type MoveCellProps = {
  readonly san: string | undefined;
  readonly current: boolean;
  readonly currentRef: RefObject<HTMLButtonElement | null>;
  readonly onGo: () => void;
};

function MoveCell({ san, current, currentRef, onGo }: MoveCellProps) {
  return san === undefined ? (
    <span />
  ) : (
    <button
      ref={current ? currentRef : undefined}
      type="button"
      aria-current={current ? "step" : undefined}
      onClick={onGo}
      className="h-8 touch-manipulation rounded-md px-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=step]:bg-muted aria-[current=step]:font-semibold"
    >
      {san}
    </button>
  );
}

type LineMovesProps = {
  readonly view: AnalysisView;
  readonly list: RefObject<HTMLElement | null>;
  readonly follows: boolean;
  readonly onGoTo: (path: Path) => void;
};

export function CurrentLineMoves({ view, list, follows, onGoTo }: LineMovesProps) {
  const { tree, path } = view;
  const current = useRef<HTMLButtonElement>(null);
  const line = currentLine(tree, path);
  const sans = nodesAlong(tree, line).map((node) => node.san);
  const firstIndex = tree.start.turn === "white" ? 0 : -1;

  useEffect(() => {
    if (list.current !== null) {
      showMove(list.current, follows ? current.current : null);
    }
  }, [list, path, follows]);

  if (sans.length === 0) {
    return <p className="px-1 py-1.5 text-sm text-muted-foreground md:px-1">{copy.none}</p>;
  }
  const cell = (san: string | undefined, index: number) => (
    <MoveCell
      san={san}
      current={index === path.length - 1}
      currentRef={current}
      onGo={() => onGoTo(line.slice(0, index + 1))}
    />
  );
  return (
    <ol aria-label={copy.label} className="text-sm">
      {moveRows(tree.start.fullmoves, tree.start.turn, sans).map((row, at) => (
        <li key={row.number} className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-x-1">
          <span className="pr-1 text-right text-muted-foreground tabular-nums">{row.number}.</span>
          {row.white === undefined ? <span className="px-2">…</span> : cell(row.white, firstIndex + 2 * at)}
          {cell(row.black, firstIndex + 2 * at + 1)}
        </li>
      ))}
    </ol>
  );
}
