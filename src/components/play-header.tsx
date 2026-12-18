import Image from "next/image";

import { SiteLink } from "@/components/site-link";
import { ThemeToggle } from "@/components/theme-toggle";
import crown from "@/assets/stone-chess-crown.png";
import { playContent } from "@/content/play";
import { site } from "@/content/site";

export function PlayHeader() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-(--header-height) max-w-5xl items-center justify-between px-6">
        <SiteLink
          href="/"
          aria-label={playContent.home}
          className="flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <Image src={crown} alt="" width={28} height={28} loading="eager" />
          {site.name}
        </SiteLink>
        <ThemeToggle />
      </div>
    </header>
  );
}
