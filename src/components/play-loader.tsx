"use client";

import dynamic from "next/dynamic";

import { playContent } from "@/content/play";

function PlayPlaceholder() {
  return <p className="text-sm text-muted-foreground">{playContent.loading}</p>;
}

const PlayApp = dynamic(() => import("@/components/play-app"), { ssr: false, loading: PlayPlaceholder });

export function PlayLoader() {
  return <PlayApp />;
}
