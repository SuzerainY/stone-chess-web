import type { ComponentProps } from "react";

import type { ExternalHref, Href } from "@/content/site";

type SiteLinkProps = Omit<ComponentProps<"a">, "href" | "target" | "rel"> & {
  readonly href: Href;
};

const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;
const sameTab = {} as const;

function isExternal(href: Href): href is ExternalHref {
  return href.startsWith("https://");
}

export function SiteLink({ href, ...props }: SiteLinkProps) {
  return <a {...props} href={href} {...(isExternal(href) ? newTab : sameTab)} />;
}
