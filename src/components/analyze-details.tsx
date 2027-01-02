import { makeSan } from "chessops/san";
import type { NormalMove } from "chessops/types";

import type { AnalysisView } from "@/analyze/controller";
import { lineMoves } from "@/analyze/line-text";
import { showsWholeMate } from "@/analyze/mate";
import { countText, scoreText } from "@/analyze/score-text";
import { analyzeContent } from "@/content/analyze";
import type { Analysis } from "@/game/tree";

const copy = analyzeContent.details;
const headingClass = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

type ResultProps = { readonly result: Analysis; readonly position: AnalysisView["position"] };

function WholeLine({ result, position, onPlay }: ResultProps & { onPlay: (moves: readonly NormalMove[]) => void }) {
  const incomplete = result.score.kind === "mate" && !showsWholeMate(position, result);
  return (
    <section aria-label={copy.line}>
      <h2 className={headingClass}>{copy.line}</h2>
      <p className="-mx-1 mt-1 flex flex-wrap items-center text-sm">
        {lineMoves(position, result.moves).map(({ number, san }, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onPlay(result.moves.slice(0, index + 1))}
            className="h-8 touch-manipulation rounded-md px-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {number === "" ? null : <span className="text-muted-foreground tabular-nums">{number} </span>}
            {san}
          </button>
        ))}
        {incomplete ? <span className="px-1.5 text-xs text-muted-foreground">{analyzeContent.lineIncomplete}</span> : null}
      </p>
    </section>
  );
}

function Trace({ result, position }: ResultProps) {
  return (
    <section aria-label={copy.trace}>
      <h2 className={headingClass}>{copy.trace}</h2>
      <table className="mt-1 w-full text-sm tabular-nums">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            <th className="py-1 font-normal">{copy.columns.depth}</th>
            <th className="py-1 font-normal">{copy.columns.move}</th>
            <th className="py-1 text-right font-normal">{copy.columns.score}</th>
            <th className="py-1 text-right font-normal">{copy.columns.nodes}</th>
          </tr>
        </thead>
        <tbody>
          {result.trace.toReversed().map((entry) => (
            <tr key={entry.depth} className="border-t">
              <td className="py-1">{entry.depth}</td>
              <td className="py-1">{makeSan(position, entry.move)}</td>
              <td className="py-1 text-right">{scoreText(entry.score)}</td>
              <td className="py-1 text-right text-muted-foreground">{countText(entry.nodes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

type EngineDetailsProps = {
  readonly id: string;
  readonly view: AnalysisView;
  readonly onPlay: (moves: readonly NormalMove[]) => void;
};

export function EngineDetails({ id, view, onPlay }: EngineDetailsProps) {
  const { result, position } = view;
  return (
    <div id={id} className="space-y-3 px-1 pb-3 md:px-1">
      {result === undefined ? (
        <p className="text-sm text-muted-foreground">{analyzeContent.noResult}</p>
      ) : (
        <>
          <WholeLine result={result} position={position} onPlay={onPlay} />
          <Trace result={result} position={position} />
        </>
      )}
    </div>
  );
}
