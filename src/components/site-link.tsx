import type { ComponentProps } from "react";

import type { Href } from "@/content/site";

type SiteLinkProps = Omit<ComponentProps<"a">, "href" | "target" | "rel"> & {
  readonly href: Href;
};

const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;
const sameTab = {} as const;

const archiveFile = /^\/archive\/.+\.[a-z]\w*$/;

const leavesThePage = (href: Href) => href.startsWith("https://") || archiveFile.test(href);

export function SiteLink({ href, download, ...props }: SiteLinkProps) {
  const opening = download === undefined && leavesThePage(href) ? newTab : sameTab;
  return <a {...props} href={href} download={download} {...opening} />;
}
