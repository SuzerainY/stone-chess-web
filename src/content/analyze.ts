import type { Color } from "chessops/types";

import { scoreText, sideAhead } from "@/analyze/score-text";
import { playContent } from "@/content/play";
import type { Score } from "@/engine/score";
import type { DrawRule } from "@/game/rules";

export type AnalyzeContent = {
  readonly title: string;
  readonly description: string;
  readonly heading: string;
  readonly intro: string;
  readonly loading: string;
  readonly failed: string;
  readonly retry: string;
  readonly stonesView: string;
  readonly depth: (depth: number) => string;
  readonly nodes: string;
  readonly before: (score: string) => string;
  readonly beforeDepth: (depth: number) => string;
  readonly fiftyMoves: string;
  readonly lineIncomplete: string;
  readonly noResult: string;
  readonly checkmate: Readonly<Record<Color, string>>;
  readonly draws: Readonly<Record<DrawRule, string>>;
  readonly noTablebases: string;
  readonly details: {
    readonly line: string;
    readonly trace: string;
    readonly columns: { readonly depth: string; readonly move: string; readonly score: string; readonly nodes: string };
  };
  readonly moves: { readonly label: string; readonly none: string };
  readonly boardLabel: (toMove: string) => string;
  readonly controls: {
    readonly label: string;
    readonly menu: string;
    readonly stop: string;
    readonly goDeeper: string;
    readonly back: string;
    readonly forward: string;
    readonly flip: string;
  };
  readonly spokenScore: (score: Score) => string;
  readonly announcement: (score: string, depth: number, line: string) => string;
};

function spokenScore(score: Score): string {
  if (score.kind === "mate") {
    return `${playContent.colors[sideAhead(score)]} mates in ${Math.abs(score.moves)}`;
  }
  const text = scoreText(score);
  return Number(text) === 0 ? "level" : text.replace("+", "plus ").replace("-", "minus ");
}

export const analyzeContent: AnalyzeContent = {
  title: "Analyze with Stone",
  description: "See what Stone Chess thinks of any position, move by move, in your browser.",
  heading: "Analyze with Stone",
  intro:
    "Play moves for both sides and see what Stone thinks. Scores are from White's side, so above zero is better for White. Your moves stay on this device.",
  loading: "Loading Stone…",
  failed: "Stone isn't running.",
  retry: "Try again",
  stonesView: "Stone's view",
  depth: (depth) => `depth ${depth}`,
  nodes: "nodes",
  before: (score) => `was ${score}`,
  beforeDepth: (depth) => `at depth ${depth}`,
  fiftyMoves: "50-move rule",
  lineIncomplete: "line incomplete",
  noResult: "Not searched yet",
  checkmate: { white: "Checkmate: White wins", black: "Checkmate: Black wins" },
  draws: playContent.result.ends.draws,
  noTablebases: "Stone has no tablebases, so a large score here can still be a draw.",
  details: {
    line: "Stone's line",
    trace: "Depth by depth",
    columns: { depth: "Depth", move: "Move", score: "Score", nodes: "Nodes" },
  },
  moves: { label: "Moves", none: "Play a move for either side." },
  boardLabel: (toMove) => `Board, ${toMove} to move. The move list below is the full record.`,
  controls: {
    label: "Analysis controls",
    menu: "Menu",
    stop: "Stop",
    goDeeper: "Go deeper",
    back: "Back",
    forward: "Forward",
    flip: "Flip board",
  },
  spokenScore,
  announcement: (score, depth, line) => `Stone's view: ${score} at depth ${depth}. ${line}`,
};
