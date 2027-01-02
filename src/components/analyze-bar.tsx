import type { Color } from "chessops/types";
import { useState } from "react";

import type { AnalysisView } from "@/analyze/controller";
import { barText, sideAhead, whiteShare } from "@/analyze/score-text";
import { analyzeContent } from "@/content/analyze";
import type { Score } from "@/engine/score";
import type { RuleEnd } from "@/game/rules";

const levelShare = 50;
const winnersShare: Readonly<Record<Color, number>> = { white: 100, black: 0 };

function shareAtEnd({ winner }: RuleEnd): number {
  return winner === undefined ? levelShare : winnersShare[winner];
}

function BarScore({ score, orientation }: { score: Score; orientation: Color }) {
  const ahead = sideAhead(score);
  return (
    <span
      className={`absolute inset-x-0 text-center text-[10px] leading-4 font-semibold tracking-tighter tabular-nums ${ahead === orientation ? "bottom-0" : "top-0"} ${ahead === "white" ? "text-zinc-900" : "text-zinc-50"}`}
    >
      {barText(score)}
    </span>
  );
}

type EvalBarProps = Pick<AnalysisView, "result" | "end" | "status"> & { readonly orientation: Color };

export function EvalBar({ result, end, status, orientation }: EvalBarProps) {
  const score = end === undefined ? result?.score : undefined;
  const share = end === undefined ? score && whiteShare(score) : shareAtEnd(end);
  const [lastShare, setLastShare] = useState(levelShare);
  if (share !== undefined && share !== lastShare) {
    setLastShare(share);
  }
  const awaited = status === "settling" || status === "searching";
  const shown = share ?? (awaited ? lastShare : levelShare);

  return (
    <div
      role="img"
      aria-label={score === undefined ? analyzeContent.stonesView : `${analyzeContent.stonesView}: ${analyzeContent.spokenScore(score)}`}
      className="relative w-6 overflow-hidden rounded-sm border border-zinc-400 bg-zinc-800 dark:border-zinc-600"
    >
      <div
        style={{ height: `${shown}%` }}
        className={`absolute inset-x-0 bg-zinc-50 transition-[height] duration-300 motion-reduce:transition-none ${orientation === "white" ? "bottom-0" : "top-0"}`}
      />
      {score === undefined ? null : <BarScore score={score} orientation={orientation} />}
    </div>
  );
}
