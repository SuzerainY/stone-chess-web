"use client";

import { Popover } from "@base-ui/react/popover";
import { ChevronDownIcon, TableOfContentsIcon } from "lucide-react";
import { useRef, useState } from "react";

import type { ContentsEntry } from "@/archive/contents";
import { ContentsList, currentItem, useCurrentHeading } from "@/components/archive/paper-contents";

type SectionBarProps = {
  readonly entries: readonly ContentsEntry[];
  readonly label: string;
};

export function SectionBar({ entries, label }: SectionBarProps) {
  const current = useCurrentHeading(entries);
  const [open, setOpen] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  const jumped = useRef(false);
  const reading = entries.find((entry) => entry.id === current) ?? entries[0];

  function toggle(next: boolean) {
    jumped.current = false;
    setOpen(next);
  }

  function jump() {
    jumped.current = true;
    setOpen(false);
  }

  return (
    <div className="sticky top-[calc(var(--header-height)+1px)] z-10 h-(--section-bar-height) border-b bg-background/80 backdrop-blur-sm lg:hidden print:hidden">
      <Popover.Root open={open} onOpenChange={toggle}>
        <Popover.Trigger className="group flex size-full touch-manipulation items-center gap-2.5 px-6 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
          <TableOfContentsIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">{label}</span>
          <span className="min-w-0 flex-1 truncate font-medium">{reading?.label}</span>
          <ChevronDownIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground group-data-popup-open:rotate-180"
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            positionMethod="fixed"
            sideOffset={1}
            collisionPadding={0}
            collisionAvoidance={{ side: "none" }}
            className="z-50 w-(--anchor-width) lg:hidden print:hidden"
          >
            <Popover.Popup
              ref={popup}
              aria-label={label}
              initialFocus={() => popup.current && currentItem(popup.current)}
              finalFocus={() => !jumped.current}
              className="max-h-[calc(100dvh-var(--header-height)-var(--section-bar-height)-2rem)] overflow-y-auto overscroll-contain border-b bg-popover px-6 py-3 text-popover-foreground shadow-md outline-none"
            >
              <ContentsList
                entries={entries}
                current={current}
                className="text-sm"
                itemClassName="flex min-h-11 touch-manipulation items-center py-2"
                onChoose={jump}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
