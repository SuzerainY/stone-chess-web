import type { ComponentProps } from "react";

import type { Href, InPageHref } from "@/content/site";

type SiteLinkProps = Omit<ComponentProps<"a">, "href" | "target" | "rel"> & {
  readonly href: Href;
};

const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;
const sameTab = {} as const;

function isInPage(href: Href): href is InPageHref {
  return href.startsWith("#");
}

export function SiteLink({ href, ...props }: SiteLinkProps) {
  return <a {...props} href={href} {...(isInPage(href) ? sameTab : newTab)} />;
}
