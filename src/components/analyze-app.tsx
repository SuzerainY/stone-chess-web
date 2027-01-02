"use client";

import type { Color } from "chessops/types";
import { opposite } from "chessops/util";
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";

import type { AnalysisController, AnalysisView } from "@/analyze/controller";
import { lineMoves, lineText } from "@/analyze/line-text";
import { needsTablebaseNote } from "@/analyze/position-notes";
import { EvalBar } from "@/components/analyze-bar";
import { AnalyzeControls } from "@/components/analyze-controls";
import { EngineDetails } from "@/components/analyze-details";
import { EngineArea } from "@/components/analyze-engine";
import { CurrentLineMoves } from "@/components/analyze-moves";
import { MoveBoard } from "@/components/move-board";
import { keepClearOf } from "@/components/move-scroll";
import { useAnalysis } from "@/components/use-analysis";
import { analyzeContent } from "@/content/analyze";
import { playContent } from "@/content/play";
import { nodesAlong } from "@/game/tree";

const ownArrowKeys = "input, textarea, select, [role=dialog], [role=menu]";

function useArrowKeys({ back, forward }: AnalysisController) {
  useEffect(() => {
    const steps: Readonly<Record<string, () => void>> = { ArrowLeft: back, ArrowRight: forward };
    function step(event: KeyboardEvent) {
      const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      const elsewhere = event.target instanceof Element && event.target.closest(ownArrowKeys) !== null;
      if (!modified && !elsewhere) {
        steps[event.key]?.();
      }
    }
    document.addEventListener("keydown", step);
    return () => document.removeEventListener("keydown", step);
  }, [back, forward]);
}

function useClearOfControls(list: RefObject<HTMLElement | null>, controls: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const [covered, bar] = [list.current, controls.current];
    if (covered === null || bar === null) {
      return;
    }
    const clear = () => keepClearOf(bar, covered);
    clear();
    window.addEventListener("scroll", clear, { passive: true });
    window.addEventListener("resize", clear);
    return () => {
      window.removeEventListener("scroll", clear);
      window.removeEventListener("resize", clear);
    };
  }, [list, controls]);
}

function useStoneReady({ status, searchDepth }: AnalysisView): boolean {
  const [ready, setReady] = useState(false);
  const next = status !== "failed" && (ready || searchDepth !== undefined);
  if (next !== ready) {
    setReady(next);
  }
  return next;
}

function announcement({ status, result, position }: AnalysisView): string {
  if (result === undefined || (status !== "ended" && status !== "stopped")) {
    return "";
  }
  const line = lineText(lineMoves(position, result.moves));
  return analyzeContent.announcement(analyzeContent.spokenScore(result.score), result.depth, line);
}

export default function AnalyzeApp() {
  const { view, controller } = useAnalysis();
  const [orientation, setOrientation] = useState<Color>("white");
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const detailsId = useId();
  const ready = useStoneReady(view);
  useArrowKeys(controller);
  useClearOfControls(list, controls);

  const { tree, path, position, result, end } = view;
  const last = nodesAlong(tree, path).at(-1);
  const detailed = open && end === undefined && view.status !== "failed";
  const canGoForward = (last?.children ?? tree.children).length > 0;

  return (
    <div className="grid min-h-svh grid-cols-1 grid-rows-[auto_auto_minmax(4rem,1fr)] gap-y-1.5 pt-1 pb-12 md:min-h-0 md:grid-cols-[minmax(0,33.75rem)_minmax(18rem,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto] md:gap-x-6 md:gap-y-3 md:p-0">
      <div className="min-w-0 md:col-start-2">
        <EngineArea
          view={view}
          ready={ready}
          open={open}
          detailsId={detailsId}
          onToggle={() => setOpen(!open)}
          onRetry={controller.retry}
        />
      </div>
      <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1">
        <MoveBoard
          label={analyzeContent.boardLabel(playContent.colors[position.turn])}
          position={position}
          ply={path.length}
          lastMove={last?.move}
          orientation={orientation}
          mover={position.turn}
          canMove
          onMove={(move) => controller.play([move])}
          arrow={end === undefined ? result?.moves[0] : undefined}
          beside={<EvalBar result={result} end={end} status={view.status} orientation={orientation} />}
        />
      </div>
      <div className="relative min-h-16 md:col-start-2">
        <div
          ref={list}
          className="absolute inset-0 overflow-y-auto md:rounded-lg md:border md:px-2 md:pt-2"
        >
          {detailed ? <EngineDetails id={detailsId} view={view} onPlay={controller.play} /> : null}
          <div className={detailed ? "max-md:hidden md:border-t md:pt-2" : ""}>
            {needsTablebaseNote(position) ? (
              <p className="px-1 py-1 text-xs text-muted-foreground md:px-1">{analyzeContent.noTablebases}</p>
            ) : null}
            <CurrentLineMoves view={view} list={list} follows={!detailed} onGoTo={controller.goTo} />
          </div>
        </div>
      </div>
      <div className="md:col-span-2">
        <AnalyzeControls
          view={view}
          controller={controller}
          canGoForward={canGoForward}
          ref={controls}
          onFlip={() => setOrientation(opposite)}
        />
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement(view)}
      </div>
    </div>
  );
}
