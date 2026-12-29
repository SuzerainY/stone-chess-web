import { About } from "@/components/about";
import { Download } from "@/components/download";
import { Hero } from "@/components/hero";
import { LichessCard } from "@/components/lichess-card";
import { Roadmap } from "@/components/roadmap";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Team } from "@/components/team";

export default function Home() {
  return (
    <>
      <SiteHeader current="/" />
      <main className="flex-1">
        <Hero />
        <LichessCard />
        <About />
        <Download />
        <Roadmap />
        <Team />
      </main>
      <SiteFooter />
    </>
  );
}
