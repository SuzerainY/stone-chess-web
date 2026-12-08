import { About } from "@/components/about";
import { Hero } from "@/components/hero";
import { Roadmap } from "@/components/roadmap";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Team } from "@/components/team";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <About />
        <Roadmap />
        <Team />
      </main>
      <SiteFooter />
    </>
  );
}
