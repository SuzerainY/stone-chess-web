"use client";

import { useState } from "react";

import { RichText } from "@/components/rich-text";
import { SiteLink } from "@/components/site-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { playContent } from "@/content/play";
import type { PlayController } from "@/play/controller";
import { playerColor, type GameEnd, type PlayGame } from "@/play/game";
import { lichessAnalysisUrl, playPgn } from "@/play/play-pgn";
import type { PlayRecord } from "@/play/record";
import { endSentence } from "@/play/result-text";

const copy = playContent.result;

type CopyState = "idle" | "copied" | "failed";

const copyNotes: Readonly<Record<CopyState, string>> = {
  idle: "",
  copied: copy.copied,
  failed: copy.copyFailed,
};

type ResultPanelProps = {
  readonly game: PlayGame;
  readonly end: GameEnd;
  readonly record: PlayRecord;
  readonly controller: PlayController;
};

export function ResultPanel({ game, end, record, controller }: ResultPanelProps) {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const levelLabel = playContent.setup.levels[game.settings.level].label;

  function copyPgn() {
    navigator.clipboard.writeText(playPgn(game, levelLabel, playContent.pgn)).then(
      () => setCopyState("copied"),
      () => setCopyState("failed"),
    );
  }

  return (
    <section aria-labelledby="play-result-heading" className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 id="play-result-heading" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {copy.heading}
      </h2>
      <p className="text-lg font-medium">{endSentence(end, playerColor(game), copy.ends)}</p>
      <p className="text-sm text-muted-foreground">{copy.tally(levelLabel, record[game.settings.level])}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={controller.leave}>{copy.newGame}</Button>
        <Button variant="outline" onClick={copyPgn}>
          {copy.copyPgn}
        </Button>
        <SiteLink href={lichessAnalysisUrl(game)} className={buttonVariants({ variant: "outline" })}>
          {copy.lichessAnalysis}
        </SiteLink>
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {copyNotes[copyState]}
      </p>
      <p className="text-sm text-muted-foreground">
        <RichText content={playContent.setup.rated} />
      </p>
    </section>
  );
}
