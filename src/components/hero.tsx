import { DownloadIcon } from "lucide-react";
import Image from "next/image";

import { GitHubMark, LichessMark } from "@/components/brand-icons";
import { RichText } from "@/components/rich-text";
import { SiteLink } from "@/components/site-link";
import { buttonVariants } from "@/components/ui/button";
import crown from "@/assets/stone-chess-crown.png";
import { site } from "@/content/site";

const secondaryAction = buttonVariants({ variant: "outline", size: "lg", className: "px-4" });

export function Hero() {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-6 pt-20 pb-24 text-center sm:pt-28">
      <Image src={crown} alt={`${site.name} logo`} width={160} height={160} preload className="size-28 sm:size-40" />
      <h1 className="mt-8 text-4xl font-semibold tracking-tight sm:text-6xl">{site.name}</h1>
      <p className="mt-6 text-lg text-balance text-muted-foreground sm:text-xl">{site.tagline}</p>
      <p className="mt-3 text-sm text-muted-foreground">{site.heroSubline}</p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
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
      <div className="mt-8 w-full max-w-lg text-left">
        <h2 className="text-sm font-medium">{site.howToRun.heading}</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-pretty text-muted-foreground">
          {site.howToRun.steps.map((step, index) => (
            <li key={index}>
              <RichText content={step} />
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-5 max-w-xl text-sm text-balance text-muted-foreground">
        <RichText content={site.downloadCaveat} />
      </p>
    </section>
  );
}
