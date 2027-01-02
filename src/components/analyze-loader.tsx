"use client";

import dynamic from "next/dynamic";

import { analyzeContent } from "@/content/analyze";

function AnalyzePlaceholder() {
  return <p className="min-h-svh px-1 pt-2 text-sm text-muted-foreground">{analyzeContent.loading}</p>;
}

const AnalyzeApp = dynamic(() => import("@/components/analyze-app"), { ssr: false, loading: AnalyzePlaceholder });

export function AnalyzeLoader() {
  return <AnalyzeApp />;
}
