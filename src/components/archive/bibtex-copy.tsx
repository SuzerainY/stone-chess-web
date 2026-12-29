"use client";

import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";

type BibtexCopyProps = {
  readonly bibtex: string;
  readonly copyLabel: string;
  readonly copiedLabel: string;
};

export function BibtexCopy({ bibtex, copyLabel, copiedLabel }: BibtexCopyProps) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3">
      <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-5 print:break-inside-avoid print:overflow-visible print:whitespace-pre-wrap">{bibtex}</pre>
      <button
        type="button"
        className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-2 print:hidden`}
        onClick={() => {
          navigator.clipboard.writeText(bibtex).then(
            () => setCopied(true),
            () => setCopied(false),
          );
        }}
      >
        {copied ? copiedLabel : copyLabel}
      </button>
    </div>
  );
}
