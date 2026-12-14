"use client";

import { useLichessWatch } from "@/components/lichess-watch";
import { LichessStats } from "@/components/lichess-stats";

export function LiveLichessStats() {
  return <LichessStats result={useLichessWatch().profile} />;
}
