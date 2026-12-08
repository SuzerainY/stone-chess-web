"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { lichessContent } from "@/content/lichess";
import type { ProfileResult } from "@/lichess/profile";
import { initialWatchState, type WatchState } from "@/lichess/watch";
import { createWatcher } from "@/lichess/watcher";

type LichessWatch = {
  readonly state: WatchState;
  readonly profile: ProfileResult | undefined;
};

const LichessWatchContext = createContext<LichessWatch>({ state: initialWatchState, profile: undefined });

export function useLichessWatch(): LichessWatch {
  return useContext(LichessWatchContext);
}

function isVisible(): boolean {
  return document.visibilityState === "visible";
}

export function LichessWatchProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialWatchState);
  const [profile, setProfile] = useState<ProfileResult | undefined>(undefined);

  useEffect(() => {
    const watcher = createWatcher({
      username: lichessContent.username,
      fetch: (input, init) => fetch(input, init),
      random: Math.random,
      onChange: setState,
      onProfile: setProfile,
    });
    const sync = () => watcher.setVisible(isVisible());
    const hide = () => watcher.setVisible(false);
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("pagehide", hide);
      watcher.stop();
    };
  }, []);

  return <LichessWatchContext value={{ state, profile }}>{children}</LichessWatchContext>;
}
