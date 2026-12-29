"use client";

import { Menu } from "@base-ui/react/menu";
import { DownloadIcon, LinkIcon, Share2Icon } from "lucide-react";
import { useState } from "react";

import { SiteLink } from "@/components/site-link";
import { buttonVariants } from "@/components/ui/button";
import type { ArchiveHref } from "@/content/site";

export type SharePdf = {
  readonly href: ArchiveHref;
  readonly fileName: string;
};

export type ShareLabels = {
  readonly share: string;
  readonly copyLink: string;
  readonly downloadPdf: string;
  readonly copied: string;
  readonly notCopied: string;
};

type ShareMenuProps = {
  readonly url: string;
  readonly pdf: SharePdf | undefined;
  readonly labels: ShareLabels;
};

type CopyState = "idle" | "copied" | "failed";

const itemClass =
  "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none select-none " +
  "data-highlighted:bg-muted data-highlighted:text-foreground";
const iconClass = "size-4 text-muted-foreground";

function writeLink(url: string): Promise<void> {
  return navigator.clipboard === undefined ? Promise.reject(new Error("no clipboard")) : navigator.clipboard.writeText(url);
}

export function ShareMenu({ url, pdf, labels }: ShareMenuProps) {
  const [state, setState] = useState<CopyState>("idle");
  const message: Readonly<Record<CopyState, string>> = { idle: "", copied: labels.copied, failed: labels.notCopied };
  return (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger className={buttonVariants({ variant: "outline" })}>
          <Share2Icon aria-hidden />
          {labels.share}
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="start" className="z-50">
            <Menu.Popup className="min-w-40 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md outline-none">
              <Menu.Item
                className={itemClass}
                onClick={() => {
                  writeLink(url).then(
                    () => setState("copied"),
                    () => setState("failed"),
                  );
                }}
              >
                <LinkIcon aria-hidden className={iconClass} />
                {labels.copyLink}
              </Menu.Item>
              {pdf === undefined ? null : (
                <Menu.LinkItem className={itemClass} render={<SiteLink href={pdf.href} download={pdf.fileName} />}>
                  <DownloadIcon aria-hidden className={iconClass} />
                  {labels.downloadPdf}
                </Menu.LinkItem>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <p role="status" className={state === "idle" ? "sr-only" : "basis-full text-sm text-muted-foreground"}>
        {message[state]}
      </p>
    </>
  );
}
