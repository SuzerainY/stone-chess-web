import { About } from "@/components/about";
import { Download } from "@/components/download";
import { Hero } from "@/components/hero";
import { LichessWatchProvider } from "@/components/lichess-watch";
import { LiveGame } from "@/components/live-game";
import { Roadmap } from "@/components/roadmap";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Team } from "@/components/team";
import { lichessContent } from "@/content/lichess";
import { getCachedLichess } from "@/lichess/cached-lichess";

export default async function Home() {
  const snapshot = await getCachedLichess(lichessContent.username);
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <LichessWatchProvider snapshot={snapshot}>
          <Hero />
          <LiveGame />
        </LichessWatchProvider>
        <About />
        <Download />
        <Roadmap />
        <Team />
      </main>
      <SiteFooter />
    </>
  );
}
