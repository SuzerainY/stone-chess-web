"use client";

import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";

type ExpandableAbstractProps = {
  readonly label: string;
  readonly paperTitle: string;
  readonly actions: ReactNode;
  readonly children: ReactNode;
};

export function ExpandableAbstract({ label, paperTitle, actions, children }: ExpandableAbstractProps) {
  return (
    <Collapsible.Root>
      <div className="flex flex-wrap items-center gap-2">
        <Collapsible.Trigger
          aria-label={`${label}: ${paperTitle}`}
          className={buttonVariants({ variant: "outline", className: "group/abstract" })}
        >
          <ChevronRightIcon aria-hidden className="transition-transform group-aria-expanded/abstract:rotate-90" />
          {label}
        </Collapsible.Trigger>
        {actions}
      </div>
      <Collapsible.Panel keepMounted hiddenUntilFound>
        <div className="passages mt-4 max-w-3xl border-t pt-1">{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
