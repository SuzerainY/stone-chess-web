"use client";

import { ArrowLeftIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { currentHeading, type ContentsEntry } from "@/archive/contents";
import { SiteLink } from "@/components/site-link";
import type { Link } from "@/content/site";

const endSlackPx = 2;
const indentRem = 0.75;

function measure(entries: readonly ContentsEntry[]): string | undefined {
  const page = document.documentElement;
  const headings = entries.flatMap(({ id }) => {
    const heading = document.getElementById(id);
    return heading === null
      ? []
      : [{ id, top: heading.getBoundingClientRect().top, clearance: parseFloat(getComputedStyle(heading).scrollMarginTop) }];
  });
  return currentHeading(headings, {
    atEnd: window.scrollY + window.innerHeight >= page.scrollHeight - endSlackPx,
    target: window.location.hash.slice(1),
  });
}

export function useCurrentHeading(entries: readonly ContentsEntry[]): string | undefined {
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCurrent(measure(entries)));
    };
    const events = ["scroll", "resize", "hashchange"] as const;
    update();
    events.forEach((event) => window.addEventListener(event, update, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((event) => window.removeEventListener(event, update));
    };
  }, [entries]);
  return current;
}

function keepInView(panel: HTMLElement, item: Element) {
  const frame = panel.getBoundingClientRect();
  const { top, bottom } = item.getBoundingClientRect();
  panel.scrollTop += Math.min(top - frame.top, 0) + Math.max(bottom - frame.bottom, 0);
}

export function BackToArchive({ link, className }: { link: Link<"/archive">; className: string }) {
  return (
    <SiteLink
      href={link.href}
      className={`items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground ${className}`}
    >
      <ArrowLeftIcon aria-hidden className="size-4" />
      {link.label}
    </SiteLink>
  );
}

type ContentsListProps = {
  readonly entries: readonly ContentsEntry[];
  readonly current: string | undefined;
  readonly className: string;
  readonly itemClassName: string;
  readonly onChoose?: () => void;
};

export function ContentsList({ entries, current, className, itemClassName, onChoose }: ContentsListProps) {
  return (
    <ul className={`border-l ${className}`}>
      {entries.map((entry) => (
        <li key={entry.id}>
          <SiteLink
            href={`#${entry.id}`}
            aria-current={entry.id === current ? "location" : undefined}
            onClick={onChoose}
            style={{ paddingLeft: `${indentRem * (entry.depth + 1)}rem` }}
            className={`-ml-px border-l border-transparent text-muted-foreground hover:text-foreground aria-[current=location]:border-foreground aria-[current=location]:font-medium aria-[current=location]:text-foreground ${itemClassName}`}
          >
            {entry.label}
          </SiteLink>
        </li>
      ))}
    </ul>
  );
}

export const currentItem = (panel: HTMLElement) => panel.querySelector<HTMLElement>("[aria-current=location]");

type PaperContentsProps = {
  readonly entries: readonly ContentsEntry[];
  readonly label: string;
  readonly back: Link<"/archive">;
};

export function PaperContents({ entries, label, back }: PaperContentsProps) {
  const current = useCurrentHeading(entries);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const item = panel.current && currentItem(panel.current);
    if (panel.current && item) {
      keepInView(panel.current, item);
    }
  }, [current]);
  return (
    <aside
      ref={panel}
      className="sticky top-[calc(var(--header-height)+2.5rem)] hidden max-h-[calc(100dvh-var(--header-height)-4rem)] overflow-y-auto [scrollbar-width:thin] lg:block print:hidden"
    >
      <BackToArchive link={back} className="flex" />
      <nav aria-label={label} className="mt-5">
        <p className="text-sm font-medium">{label}</p>
        <ContentsList
          entries={entries}
          current={current}
          className="mt-2 text-[0.8rem] leading-5"
          itemClassName="block py-[3px]"
        />
      </nav>
    </aside>
  );
}
