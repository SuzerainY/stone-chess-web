"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { lichessContent } from "@/content/lichess";
import type { LichessSnapshot } from "@/lichess/cached-lichess";
import { profileUnavailable, type ProfileResult } from "@/lichess/profile";
import { watchStateFrom, type WatchState } from "@/lichess/watch";
import { createWatcher } from "@/lichess/watcher";

type LichessWatch = {
  readonly state: WatchState;
  readonly profile: ProfileResult;
};

const LichessWatchContext = createContext<LichessWatch>({ state: watchStateFrom(undefined), profile: profileUnavailable });

export function useLichessWatch(): LichessWatch {
  return useContext(LichessWatchContext);
}

function isVisible(): boolean {
  return document.visibilityState === "visible";
}

type ProviderProps = {
  readonly snapshot: LichessSnapshot;
  readonly children: ReactNode;
};

export function LichessWatchProvider({ snapshot, children }: ProviderProps) {
  const [initialState] = useState(() => watchStateFrom(snapshot.lastGame));
  const [state, setState] = useState(initialState);
  const [profile, setProfile] = useState(snapshot.profile);

  useEffect(() => {
    const watcher = createWatcher({
      username: lichessContent.username,
      fetch: (input, init) => fetch(input, init),
      random: Math.random,
      initialState,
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
  }, [initialState]);

  return <LichessWatchContext value={{ state, profile }}>{children}</LichessWatchContext>;
}
