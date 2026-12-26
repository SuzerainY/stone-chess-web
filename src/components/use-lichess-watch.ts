import { useEffect, useState } from "react";

import { lichessContent } from "@/content/lichess";
import type { LichessSnapshot } from "@/lichess/snapshot";
import type { ProfileResult } from "@/lichess/profile";
import { watchStateFrom, type WatchState } from "@/lichess/watch";
import { createWatcher } from "@/lichess/watcher";

export type LichessWatch = {
  readonly state: WatchState;
  readonly profile: ProfileResult;
};

function isVisible(): boolean {
  return document.visibilityState === "visible";
}

export function useLichessWatch(snapshot: LichessSnapshot): LichessWatch {
  const [initialState] = useState(() => watchStateFrom(snapshot.lastGame));
  const [state, setState] = useState(initialState);
  const [profile, setProfile] = useState(snapshot.profile);
  const [serverProfile] = useState(snapshot.profile);

  useEffect(() => {
    const watcher = createWatcher({
      username: lichessContent.username,
      fetch: (input, init) => fetch(input, init),
      random: Math.random,
      initialState,
      onChange: setState,
      onProfile: setProfile,
      serverProfile,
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
  }, [initialState, serverProfile]);

  return { state, profile };
}
