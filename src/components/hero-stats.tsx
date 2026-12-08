import { LiveLichessStats } from "@/components/live-lichess-stats";
import { PresenceChip } from "@/components/presence-chip";
import { lichessContent } from "@/content/lichess";
import { getCachedProfile } from "@/lichess/cached-profile";

async function CachedLichessStats() {
  const result = await getCachedProfile(lichessContent.username);
  return <LiveLichessStats result={result} />;
}

export function HeroStats() {
  return (
    <div className="mt-12 w-full">
      <div className="mb-4 flex justify-center">
        <PresenceChip />
      </div>
      <CachedLichessStats />
    </div>
  );
}
