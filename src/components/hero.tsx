import { DownloadIcon } from "lucide-react";
import Image from "next/image";

import { GitHubMark, LichessMark } from "@/components/brand-icons";
import { SiteLink } from "@/components/site-link";
import { buttonVariants } from "@/components/ui/button";
import crown from "@/assets/stone-chess-crown.png";
import { site } from "@/content/site";

const secondaryAction = buttonVariants({ variant: "outline", size: "lg", className: "px-4" });

export function Hero() {
  return (
    <section className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 px-6 pt-10 pb-8 text-center md:flex-nowrap md:justify-start md:gap-x-10 md:text-left">
      <Image
        src={crown}
        alt={`${site.name} logo`}
        width={160}
        height={160}
        preload
        className="size-14 shrink-0 md:size-40"
      />
      <div className="contents md:flex md:min-w-0 md:flex-col">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">{site.name}</h1>
        <p className="mt-4 basis-full text-lg text-balance text-muted-foreground sm:text-xl">{site.tagline}</p>
        <p className="mt-3 basis-full text-sm text-muted-foreground">{site.heroSubline}</p>
        <div className="mt-6 flex basis-full flex-wrap justify-center gap-3 md:justify-start">
          <SiteLink href={site.links.download.href} className={buttonVariants({ size: "lg", className: "px-4" })}>
            <DownloadIcon />
            {site.links.download.label}
          </SiteLink>
          <SiteLink href={site.links.github.href} className={secondaryAction}>
            <GitHubMark />
            {site.links.github.label}
          </SiteLink>
          <SiteLink href={site.links.lichess.href} className={secondaryAction}>
            <LichessMark />
            {site.links.lichess.label}
          </SiteLink>
        </div>
      </div>
    </section>
  );
}
