"use client";

import { useLichessWatch } from "@/components/lichess-watch";
import { SiteLink } from "@/components/site-link";
import { lichessContent } from "@/content/lichess";
import type { Presence } from "@/lichess/watch";

const presences: readonly Presence[] = ["playing", "online", "offline"];

const dotClass: Readonly<Record<Presence, string>> = {
  playing: "bg-red-500 motion-safe:animate-pulse",
  online: "bg-emerald-500",
  offline: "bg-muted-foreground/50",
};

const chipClass = "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium";

function ChipLabel({ presence }: { presence: Presence | undefined }) {
  return (
    <span className="inline-grid">
      {presences.map((reserved) => (
        <span key={reserved} aria-hidden className="invisible col-start-1 row-start-1">
          {lichessContent.presence[reserved]}
        </span>
      ))}
      <span className="col-start-1 row-start-1">{presence === undefined ? null : lichessContent.presence[presence]}</span>
    </span>
  );
}

function ChipContent({ presence }: { presence: Presence }) {
  return (
    <>
      <span aria-hidden className={`size-2 rounded-full ${dotClass[presence]}`} />
      <ChipLabel presence={presence} />
    </>
  );
}

function ReservedChip() {
  return (
    <span aria-hidden className={`${chipClass} invisible`}>
      <span className="size-2" />
      <ChipLabel presence={undefined} />
    </span>
  );
}

export function PresenceChip() {
  const { presence } = useLichessWatch().state;
  switch (presence) {
    case undefined:
      return <ReservedChip />;
    case "playing":
      return (
        <SiteLink href="#live" className={`${chipClass} hover:bg-muted`}>
          <ChipContent presence={presence} />
        </SiteLink>
      );
    case "online":
    case "offline":
      return (
        <span className={`${chipClass} text-muted-foreground`}>
          <ChipContent presence={presence} />
        </span>
      );
  }
}
