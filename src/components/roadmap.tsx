import { ArrowUpRightIcon, CheckIcon, ChevronRightIcon, CircleCheckIcon, CircleIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SiteLink } from "@/components/site-link";
import { badgeVariants } from "@/components/ui/badge";
import { site, type FeatureState, type PhaseStatus, type RoadmapPhase, type TrackedFeature } from "@/content/site";

type StatusStyle = {
  readonly marker: string;
  readonly mark: (phase: RoadmapPhase) => ReactNode;
  readonly title: string;
  readonly text: string;
  readonly label: string;
  readonly ariaCurrent: "step" | undefined;
  readonly collapsed: boolean;
};

const statusStyle = {
  done: {
    marker: "bg-muted text-muted-foreground",
    mark: () => <CheckIcon className="size-4" aria-hidden />,
    title: "font-medium text-muted-foreground",
    text: "text-muted-foreground",
    label: "sr-only",
    ariaCurrent: undefined,
    collapsed: true,
  },
  current: {
    marker: "bg-primary text-primary-foreground ring-4 ring-primary/15",
    mark: (phase) => phase.number,
    title: "font-semibold text-foreground",
    text: "text-foreground",
    label: badgeVariants(),
    ariaCurrent: "step",
    collapsed: false,
  },
  planned: {
    marker: "border bg-background text-foreground",
    mark: (phase) => phase.number,
    title: "font-medium text-foreground",
    text: "text-muted-foreground",
    label: "sr-only",
    ariaCurrent: undefined,
    collapsed: true,
  },
} as const satisfies Record<PhaseStatus, StatusStyle>;

const featureMark = {
  done: CircleCheckIcon,
  pending: CircleIcon,
} as const satisfies Record<FeatureState, LucideIcon>;

const featureList = "passages mt-1 text-sm leading-6";

function FeatureList({ features, className }: { features: readonly string[]; className: string }) {
  return (
    <ul className={`${featureList} list-disc pl-5 marker:text-muted-foreground ${className}`}>
      {features.map((feature) => (
        <li key={feature}>{feature}</li>
      ))}
    </ul>
  );
}

function TrackedFeatureItem({ feature }: { feature: TrackedFeature }) {
  const Mark = featureMark[feature.state];

  return (
    <li className="flex gap-2">
      <Mark className="mt-1 size-4 shrink-0" aria-hidden />
      <span className="flex-1">
        <span className="sr-only">{site.roadmap.featureLabels[feature.state]} </span>
        {feature.label}
      </span>
    </li>
  );
}

function TrackedFeatureList({ features, className }: { features: readonly TrackedFeature[]; className: string }) {
  return (
    <ul role="list" className={`${featureList} ${className}`}>
      {features.map((feature) => (
        <TrackedFeatureItem key={feature.label} feature={feature} />
      ))}
    </ul>
  );
}

function PhaseFeatures({ phase, className }: { phase: RoadmapPhase; className: string }) {
  return phase.status === "current" ? (
    <TrackedFeatureList features={phase.features} className={className} />
  ) : (
    <FeatureList features={phase.features} className={className} />
  );
}

function PhaseResult({ result, className }: { result: string | undefined; className: string }) {
  return result === undefined ? null : <p className={`passages mt-3 text-sm leading-6 ${className}`}>{result}</p>;
}

function PhaseTarget({ target }: { target: string | undefined }) {
  return target === undefined ? null : (
    <p className="mt-3 font-mono text-xs text-muted-foreground">
      {site.roadmap.targetLabel} {target}
    </p>
  );
}

type PhaseProps = {
  readonly phase: RoadmapPhase;
  readonly style: StatusStyle;
};

function PhaseTitle({ phase, style }: PhaseProps) {
  return (
    <>
      <h3 className={`tracking-tight ${style.title}`}>
        <span className="font-normal text-muted-foreground">
          {site.roadmap.phaseLabel} {phase.number} ·{" "}
        </span>
        {phase.title}
      </h3>
      <span className={style.label}>{site.roadmap.statusLabels[phase.status]}</span>
    </>
  );
}

function OpenPhase({ phase, style }: PhaseProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <PhaseTitle phase={phase} style={style} />
      </div>
      <PhaseFeatures phase={phase} className={style.text} />
    </>
  );
}

function FoldedPhase({ phase, style }: PhaseProps) {
  return (
    <details className="group/phase">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-x-2 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <PhaseTitle phase={phase} style={style} />
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open/phase:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <PhaseFeatures phase={phase} className={style.text} />
    </details>
  );
}

function PhaseItem({ phase }: { phase: RoadmapPhase }) {
  const style = statusStyle[phase.status];

  return (
    <li aria-current={style.ariaCurrent} className="group relative grid grid-cols-[2rem_1fr] gap-x-5 pb-5 last:pb-0">
      <span aria-hidden className="absolute top-9 bottom-1 left-4 w-px -translate-x-1/2 bg-border group-last:hidden" />
      <span
        aria-hidden
        className={`flex size-8 items-center justify-center rounded-full font-mono text-sm font-medium ${style.marker}`}
      >
        {style.mark(phase)}
      </span>
      <div className="pt-1">
        {style.collapsed ? <FoldedPhase phase={phase} style={style} /> : <OpenPhase phase={phase} style={style} />}
        <PhaseResult result={phase.result} className={style.text} />
        <PhaseTarget target={phase.target} />
      </div>
    </li>
  );
}

export function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-heading" className="mx-auto max-w-5xl px-6 py-12">
      <h2 id="roadmap-heading" className="text-2xl font-semibold tracking-tight">
        {site.roadmap.heading}
      </h2>
      <p className="passages mt-4 max-w-3xl text-muted-foreground">{site.roadmap.intro}</p>
      <ol className="mt-6 max-w-3xl">
        {site.roadmap.phases.map((phase) => (
          <PhaseItem key={phase.number} phase={phase} />
        ))}
      </ol>
      <SiteLink
        href={site.roadmap.fullRoadmap.href}
        className="mt-6 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
      >
        {site.roadmap.fullRoadmap.label}
        <ArrowUpRightIcon className="size-4" aria-hidden />
      </SiteLink>
    </section>
  );
}
