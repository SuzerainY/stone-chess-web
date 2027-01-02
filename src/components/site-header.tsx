import Image from "next/image";

import { GitHubMark } from "@/components/brand-icons";
import { SiteLink } from "@/components/site-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import crown from "@/assets/stone-chess-crown.png";
import { archiveContent } from "@/content/archive";
import { site, type RouteHref } from "@/content/site";

const nav = [...site.nav, archiveContent.link];

type SiteHeaderProps = { readonly current: RouteHref; readonly scrollsAway?: boolean };

export function SiteHeader({ current, scrollsAway = false }: SiteHeaderProps) {
  return (
    <header
      className={`${scrollsAway ? "" : "sticky top-0 "}z-10 border-b bg-background/80 backdrop-blur-sm print:hidden`}
    >
      <div className="mx-auto flex h-(--header-height) max-w-5xl items-center justify-between px-6">
        <SiteLink
          href={current === "/" ? "#top" : "/"}
          aria-label={site.homeLabel}
          className="flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <Image src={crown} alt="" width={28} height={28} loading="eager" />
          <span className="whitespace-nowrap max-sm:sr-only">{site.name}</span>
        </SiteLink>
        <nav aria-label={site.navLabel} className="flex items-center sm:gap-1">
          {nav.map((link) => (
            <SiteLink
              key={link.href}
              href={link.href}
              aria-current={link.href === current ? "page" : undefined}
              className={buttonVariants({ variant: "ghost", className: "aria-[current=page]:bg-muted" })}
            >
              {link.label}
            </SiteLink>
          ))}
          <SiteLink
            href={site.links.github.href}
            aria-label={`${site.name} on ${site.links.github.label}`}
            className={buttonVariants({ variant: "ghost", size: "icon", className: "max-sm:hidden" })}
          >
            <GitHubMark className="size-4" />
          </SiteLink>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
