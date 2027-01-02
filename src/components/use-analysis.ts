import { useEffect, useState, useSyncExternalStore } from "react";

import {
  createAnalysisController,
  type AnalysisController,
  type AnalysisDependencies,
  type AnalysisView,
} from "@/analyze/controller";
import { searchMsFor } from "@/analyze/search-time";
import { compileStone, createEngine, spawnStoneWorker } from "@/engine/engine";
import { hashMbFor, startupCommands } from "@/engine/options";

function browserDependencies(): AnalysisDependencies {
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  let compiled: Promise<WebAssembly.Module> | undefined;
  return {
    searchMs: searchMsFor(coarsePointer),
    connectEngine(onFailure) {
      compiled ??= compileStone();
      return createEngine({
        module: compiled,
        startup: startupCommands(hashMbFor(coarsePointer)),
        onFailure() {
          compiled = undefined;
          onFailure();
        },
        spawnWorker: spawnStoneWorker,
      });
    },
    after(ms, task) {
      const id = window.setTimeout(task, ms);
      return () => window.clearTimeout(id);
    },
    nextFrame(task) {
      const id = window.requestAnimationFrame(task);
      return () => window.cancelAnimationFrame(id);
    },
  };
}

export function useAnalysis(): { readonly view: AnalysisView; readonly controller: AnalysisController } {
  const [controller] = useState(() => createAnalysisController(browserDependencies()));
  const view = useSyncExternalStore(controller.subscribe, controller.view, controller.view);

  useEffect(() => {
    const sync = () => controller.setVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [controller]);

  useEffect(() => controller.connect(), [controller]);

  return { view, controller };
}
