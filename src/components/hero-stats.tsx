import { Suspense } from "react";

import { LichessStats, LichessStatsSkeleton } from "@/components/lichess-stats";
import { site } from "@/content/site";
import { getCachedProfile } from "@/lichess/cached-profile";

async function CachedLichessStats() {
  const result = await getCachedProfile(site.lichess.username);
  return <LichessStats result={result} />;
}

export function HeroStats() {
  return (
    <div className="mt-12 w-full">
      <Suspense fallback={<LichessStatsSkeleton />}>
        <CachedLichessStats />
      </Suspense>
      <p className="mx-auto mt-4 max-w-xl text-xs leading-5 text-balance text-muted-foreground">{site.stats.caption}</p>
    </div>
  );
}
