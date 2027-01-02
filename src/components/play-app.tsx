"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";

import { PlaySetup } from "@/components/play-setup";
import { PlayTable } from "@/components/play-table";
import { usePlay } from "@/components/use-play";
import type { PlayController } from "@/play/controller";

export default function PlayApp() {
  const { view, controller } = usePlay();
  const board = useRef<HTMLDivElement>(null);

  const startWithBoardInView: PlayController["start"] = (settings, start) => {
    flushSync(() => controller.start(settings, start));
    board.current?.scrollIntoView({ behavior: "instant", block: "nearest" });
  };

  return (
    <>
      {view.game === undefined ? (
        <PlaySetup engine={view.engine} record={view.record} onStart={startWithBoardInView} />
      ) : (
        <PlayTable view={view} game={view.game} controller={controller} boardRef={board} />
      )}
      <div aria-live="polite" className="sr-only">
        {view.announcement}
      </div>
    </>
  );
}
