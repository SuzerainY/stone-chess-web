import Image from "next/image";

import { visiblePapers } from "@/archive/published";
import { GitHubMark } from "@/components/brand-icons";
import { SiteLink } from "@/components/site-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import crown from "@/assets/stone-chess-crown.png";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export function SiteHeader() {
  const nav = visiblePapers().length > 0 ? [...site.nav, archiveContent.link] : site.nav;
  return (
    <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-(--header-height) max-w-5xl items-center justify-between px-6">
        <SiteLink href="#top" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <Image src={crown} alt="" width={28} height={28} loading="eager" />
          <span className="whitespace-nowrap max-[25rem]:sr-only">{site.name}</span>
        </SiteLink>
        <nav className="flex items-center gap-1">
          {nav.map((link) => (
            <SiteLink key={link.href} href={link.href} className={buttonVariants({ variant: "ghost" })}>
              {link.label}
            </SiteLink>
          ))}
          <SiteLink
            href={site.links.github.href}
            aria-label={`${site.name} on ${site.links.github.label}`}
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <GitHubMark className="size-4" />
          </SiteLink>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
