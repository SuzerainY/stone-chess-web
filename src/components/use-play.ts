import { useEffect, useState, useSyncExternalStore } from "react";

import { compileStone, createEngine, spawnStoneWorker } from "@/engine/engine";
import { createModuleLoader } from "@/engine/module-loader";
import { hashMbFor, startupCommands } from "@/engine/options";
import { createPlayController, type PlayController, type PlayDependencies, type PlayView } from "@/play/controller";
import { randomSeed } from "@/play/random";
import { decodeRecord, encodeRecord, recordStorageKey } from "@/play/record";

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function browserDependencies(): PlayDependencies {
  const loadModule = createModuleLoader(compileStone);
  return {
    now: () => Date.now(),
    loadRecord: () => decodeRecord(storage()?.getItem(recordStorageKey) ?? null),
    saveRecord: (record) => storage()?.setItem(recordStorageKey, encodeRecord(record)),
    connectEngine: (onStatus) => {
      const compiled = loadModule();
      compiled.then(
        () => onStatus("ready"),
        () => onStatus("failed"),
      );
      return createEngine({
        module: compiled,
        startup: startupCommands(hashMbFor(window.matchMedia("(pointer: coarse)").matches)),
        onFailure: () => onStatus("failed"),
        spawnWorker: spawnStoneWorker,
      });
    },
    every: (ms, task) => {
      const id = window.setInterval(task, ms);
      return () => window.clearInterval(id);
    },
    after: (ms, task) => {
      const id = window.setTimeout(task, ms);
      return () => window.clearTimeout(id);
    },
    seed: () => randomSeed(Math.random),
  };
}

export function usePlay(): { readonly view: PlayView; readonly controller: PlayController } {
  const [controller] = useState(() => createPlayController(browserDependencies()));
  const view = useSyncExternalStore(controller.subscribe, controller.view, controller.view);

  useEffect(() => controller.connect(), [controller]);

  useEffect(() => {
    const sync = () => controller.setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [controller]);

  return { view, controller };
}
