"use client";

import { useLichessWatch } from "@/components/lichess-watch";
import { LichessStats } from "@/components/lichess-stats";
import type { ProfileResult } from "@/lichess/profile";

export function LiveLichessStats({ result }: { result: ProfileResult }) {
  const { profile } = useLichessWatch();
  return <LichessStats result={profile ?? result} />;
}
