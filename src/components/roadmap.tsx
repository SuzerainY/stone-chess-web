import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SiteLink } from "@/components/site-link";
import { badgeVariants } from "@/components/ui/badge";
import { site, type PhaseStatus, type RoadmapPhase } from "@/content/site";

type StatusStyle = {
  readonly marker: string;
  readonly mark: (phase: RoadmapPhase) => ReactNode;
  readonly title: string;
  readonly summary: string;
  readonly label: string;
  readonly ariaCurrent: "step" | undefined;
};

const statusStyle = {
  done: {
    marker: "bg-muted text-muted-foreground",
    mark: () => <CheckIcon className="size-4" aria-hidden />,
    title: "font-medium text-muted-foreground",
    summary: "text-muted-foreground",
    label: "sr-only",
    ariaCurrent: undefined,
  },
  current: {
    marker: "bg-primary text-primary-foreground ring-4 ring-primary/15",
    mark: (phase) => phase.number,
    title: "font-semibold text-foreground",
    summary: "text-foreground",
    label: badgeVariants(),
    ariaCurrent: "step",
  },
  planned: {
    marker: "border bg-background text-foreground",
    mark: (phase) => phase.number,
    title: "font-medium text-foreground",
    summary: "text-muted-foreground",
    label: "sr-only",
    ariaCurrent: undefined,
  },
} as const satisfies Record<PhaseStatus, StatusStyle>;

function PhaseTarget({ target }: { target: string | undefined }) {
  return target === undefined ? null : (
    <p className="mt-3 font-mono text-xs text-muted-foreground">
      {site.roadmap.targetLabel} {target}
    </p>
  );
}

function PhaseProgress({ progress, className }: { progress: string | undefined; className: string }) {
  return progress === undefined ? null : (
    <p className={`mt-3 text-sm leading-6 ${className}`}>{progress}</p>
  );
}

function PhaseItem({ phase }: { phase: RoadmapPhase }) {
  const style = statusStyle[phase.status];

  return (
    <li aria-current={style.ariaCurrent} className="group relative grid grid-cols-[2rem_1fr] gap-x-5 pb-8 last:pb-0">
      <span aria-hidden className="absolute top-9 bottom-1 left-4 w-px -translate-x-1/2 bg-border group-last:hidden" />
      <span
        aria-hidden
        className={`flex size-8 items-center justify-center rounded-full font-mono text-sm font-medium ${style.marker}`}
      >
        {style.mark(phase)}
      </span>
      <div className="pt-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className={`tracking-tight ${style.title}`}>
            <span className="font-normal text-muted-foreground">
              {site.roadmap.phaseLabel} {phase.number} ·{" "}
            </span>
            {phase.title}
          </h3>
          <span className={style.label}>{site.roadmap.statusLabels[phase.status]}</span>
        </div>
        <p className={`mt-2 text-sm leading-6 ${style.summary}`}>{phase.summary}</p>
        <PhaseProgress progress={phase.progress} className={style.summary} />
        <PhaseTarget target={phase.target} />
      </div>
    </li>
  );
}

export function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-heading" className="mx-auto max-w-5xl px-6 py-20">
      <h2 id="roadmap-heading" className="text-2xl font-semibold tracking-tight">
        {site.roadmap.heading}
      </h2>
      <p className="mt-4 max-w-3xl text-muted-foreground">{site.roadmap.intro}</p>
      <ol className="mt-10 max-w-3xl">
        {site.roadmap.phases.map((phase) => (
          <PhaseItem key={phase.number} phase={phase} />
        ))}
      </ol>
      <SiteLink
        href={site.roadmap.fullRoadmap.href}
        className="mt-10 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
      >
        {site.roadmap.fullRoadmap.label}
        <ArrowUpRightIcon className="size-4" aria-hidden />
      </SiteLink>
    </section>
  );
}
