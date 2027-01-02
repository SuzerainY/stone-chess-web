import type { Metadata } from "next";

import { AnalyzeLoader } from "@/components/analyze-loader";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { analyzeContent } from "@/content/analyze";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: `${analyzeContent.title} · ${site.name}`,
  description: analyzeContent.description,
  robots: { index: false },
};

const footerLinks = [site.links.github, site.links.lichess];

export default function AnalyzePage() {
  return (
    <>
      <SiteHeader current="/analyze" scrollsAway />
      <main className="mx-auto w-full max-w-5xl flex-1 px-2 md:px-6 md:pt-8 md:pb-12">
        <div className="max-md:sr-only">
          <h1 className="text-3xl font-semibold tracking-tight">{analyzeContent.heading}</h1>
          <p className="passages mt-2 mb-6 max-w-2xl text-muted-foreground">{analyzeContent.intro}</p>
        </div>
        <AnalyzeLoader />
      </main>
      <div className="max-md:pb-12">
        <SiteFooter links={footerLinks} />
      </div>
    </>
  );
}
