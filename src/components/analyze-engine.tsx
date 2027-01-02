import { ChevronDownIcon } from "lucide-react";
import { useMemo } from "react";

import type { AnalysisView } from "@/analyze/controller";
import { lineMoves, lineText } from "@/analyze/line-text";
import { showsWholeMate } from "@/analyze/mate";
import { fiftyMoveClock } from "@/analyze/position-notes";
import { countText, scoreText } from "@/analyze/score-text";
import { Button } from "@/components/ui/button";
import { analyzeContent } from "@/content/analyze";
import type { RuleEnd } from "@/game/rules";
import type { Analysis } from "@/game/tree";

const copy = analyzeContent;
const waiting = "…";

function endText(end: RuleEnd): string {
  return end.reason === "checkmate" ? copy.checkmate[end.winner] : copy.draws[end.reason];
}

function emptyText({ status }: AnalysisView, ready: boolean): string {
  if (status === "stopped" || status === "paused") {
    return copy.noResult;
  }
  return ready ? waiting : copy.loading;
}

function FiftyMoves({ position }: Pick<AnalysisView, "position">) {
  const clock = fiftyMoveClock(position);
  return clock === undefined ? null : (
    <span className={clock.prominent ? "font-semibold text-destructive" : ""}>
      <span className="max-sm:sr-only @max-[23rem]:sr-only">{copy.fiftyMoves} </span>
      {clock.halfmoves}/100
    </span>
  );
}

function Numbers({ result, position }: { result: Analysis; position: AnalysisView["position"] }) {
  return (
    <span className="flex h-6.5 min-w-0 flex-wrap items-baseline gap-x-2 overflow-hidden">
      <span className="sr-only">{copy.stonesView}: </span>
      <span className="min-w-10 text-base font-semibold text-foreground">{scoreText(result.score)}</span>
      <span>{copy.depth(result.depth)}</span>
      <FiftyMoves position={position} />
      <span className={fiftyMoveClock(position) === undefined ? "" : "max-sm:hidden"}>
        {countText(result.nodes)}
        <span className="max-sm:hidden"> {copy.nodes}</span>
      </span>
    </span>
  );
}

function Before({ previous, position }: Pick<AnalysisView, "previous" | "position">) {
  return previous === undefined ? null : (
    <span className="ml-auto shrink-0">
      {copy.before(scoreText(previous.score))}
      <span className={fiftyMoveClock(position) === undefined ? "" : "@max-[18rem]:hidden"}>
        {" "}
        {copy.beforeDepth(previous.depth)}
      </span>
    </span>
  );
}

function LineRow({ result, position }: { result: Analysis; position: AnalysisView["position"] }) {
  const text = useMemo(() => lineText(lineMoves(position, result.moves)), [position, result.moves]);
  const incomplete = result.score.kind === "mate" && !showsWholeMate(position, result);
  return (
    <>
      <span className="truncate">{text}</span>
      {incomplete ? <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">{copy.lineIncomplete}</span> : null}
    </>
  );
}

const areaClass = "flex h-13 w-full items-center gap-2 px-1 md:rounded-lg md:border md:px-3";

function FailedArea({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={`${areaClass} justify-between`}>
      <p className="text-sm text-destructive">{copy.failed}</p>
      <Button variant="outline" size="lg" onClick={onRetry}>
        {copy.retry}
      </Button>
    </div>
  );
}

function FinishedArea({ end, previous, position }: { end: RuleEnd } & Pick<AnalysisView, "previous" | "position">) {
  return (
    <div className={`${areaClass} justify-between`}>
      <p className="font-semibold">{endText(end)}</p>
      <p className="text-right text-xs text-muted-foreground tabular-nums">
        <Before previous={previous} position={position} />
      </p>
    </div>
  );
}

type EngineAreaProps = {
  readonly view: AnalysisView;
  readonly ready: boolean;
  readonly open: boolean;
  readonly detailsId: string;
  readonly onToggle: () => void;
  readonly onRetry: () => void;
};

export function EngineArea({ view, ready, open, detailsId, onToggle, onRetry }: EngineAreaProps) {
  const { status, end, result, previous, position } = view;
  if (status === "failed") {
    return <FailedArea onRetry={onRetry} />;
  }
  if (end !== undefined) {
    return <FinishedArea end={end} previous={previous} position={position} />;
  }
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={detailsId}
      onClick={onToggle}
      className={`${areaClass} touch-manipulation rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50`}
    >
      <span className="min-w-0 flex-1">
        <span className="@container flex h-6.5 items-baseline gap-2 text-xs leading-6.5 whitespace-nowrap text-muted-foreground tabular-nums">
          {result === undefined ? (
            <span className="text-sm">{emptyText(view, ready)}</span>
          ) : (
            <Numbers result={result} position={position} />
          )}
          <Before previous={previous} position={position} />
        </span>
        <span className="flex h-6.5 items-baseline text-sm leading-6.5 whitespace-nowrap">
          {result === undefined ? null : <LineRow result={result} position={position} />}
        </span>
      </span>
      <ChevronDownIcon
        aria-hidden
        className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
      />
    </button>
  );
}
