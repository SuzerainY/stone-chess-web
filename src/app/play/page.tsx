import type { Metadata } from "next";

import { PlayLoader } from "@/components/play-loader";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { playContent } from "@/content/play";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: `${playContent.title} · ${site.name}`,
  description: playContent.description,
};

const footerLinks = [site.links.github, site.links.lichess];

export default function PlayPage() {
  return (
    <>
      <SiteHeader current="/play" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-8 pb-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">{playContent.heading}</h1>
        <p className="passages mt-2 max-w-2xl text-muted-foreground">{playContent.intro}</p>
        <div className="mt-6">
          <PlayLoader />
        </div>
      </main>
      <SiteFooter links={footerLinks} />
    </>
  );
}
