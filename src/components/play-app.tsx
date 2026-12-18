"use client";

import { PlaySetup } from "@/components/play-setup";
import { PlayTable } from "@/components/play-table";
import { usePlay } from "@/components/use-play";

export default function PlayApp() {
  const { view, controller } = usePlay();
  return (
    <>
      {view.game === undefined ? (
        <PlaySetup engine={view.engine} record={view.record} onStart={controller.start} />
      ) : (
        <PlayTable view={view} game={view.game} controller={controller} />
      )}
      <div aria-live="polite" className="sr-only">
        {view.announcement}
      </div>
    </>
  );
}
