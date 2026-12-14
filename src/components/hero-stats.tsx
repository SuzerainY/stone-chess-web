import { LiveLichessStats } from "@/components/live-lichess-stats";
import { PresenceChip } from "@/components/presence-chip";

export function HeroStats() {
  return (
    <div className="mt-12 w-full">
      <div className="mb-4 flex justify-center">
        <PresenceChip />
      </div>
      <LiveLichessStats />
    </div>
  );
}
