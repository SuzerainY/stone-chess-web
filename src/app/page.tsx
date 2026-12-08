import { About } from "@/components/about";
import { Download } from "@/components/download";
import { Hero } from "@/components/hero";
import { LichessWatchProvider } from "@/components/lichess-watch";
import { LiveGame } from "@/components/live-game";
import { Roadmap } from "@/components/roadmap";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Team } from "@/components/team";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <LichessWatchProvider>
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
