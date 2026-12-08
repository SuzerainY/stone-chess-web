"use client";

import { useLichessWatch } from "@/components/lichess-watch";
import { SiteLink } from "@/components/site-link";
import { lichessContent } from "@/content/lichess";
import type { Presence } from "@/lichess/watch";

const presences: readonly Presence[] = ["playing", "online", "offline"];

const dotClass: Readonly<Record<Presence | "unknown", string>> = {
  playing: "bg-red-500 motion-safe:animate-pulse",
  online: "bg-emerald-500",
  offline: "bg-muted-foreground/50",
  unknown: "bg-muted-foreground/25",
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

export function PresenceChip() {
  const { presence } = useLichessWatch().state;
  const content = (
    <>
      <span aria-hidden className={`size-2 rounded-full ${dotClass[presence ?? "unknown"]}`} />
      <ChipLabel presence={presence} />
    </>
  );
  return presence === "playing" ? (
    <SiteLink href="#live" className={`${chipClass} hover:bg-muted`}>
      {content}
    </SiteLink>
  ) : (
    <span className={`${chipClass} text-muted-foreground`}>{content}</span>
  );
}
