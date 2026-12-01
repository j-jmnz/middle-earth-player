// The web app's update offer (docs/architecture.md, Web app): the update ribbon (ribbon.canvaskit.tsx) shows it while a newer service worker waits. The hook also registers the worker
// after the first paint (src/ui/web/worker-updates.ts has the rules) and tells it whether a game is on screen, since the page never reloads under one. Web only: no other build calls it.
import { useEffect } from "react";
import { useStore } from "zustand";

import { browserHost, setGameOnScreen, startWorkerUpdates, WORKER_OFFER, workerUpdates } from "../../ui/web/worker-updates";
import { webAppBuild } from "../nav/webapp";

/** The offer to show, or null: a newer worker waits and the player has not closed the ribbon. Registers the worker in the web app's build. */
export function useWorkerOffer(gameOnScreen: boolean): string | null {
  useEffect(() => {
    if (!webAppBuild()) return;
    return startWorkerUpdates(browserHost(), (message) => console.warn(message));
  }, []);
  useEffect(() => {
    setGameOnScreen(gameOnScreen);
  }, [gameOnScreen]);
  const offered = useStore(workerUpdates, (state) => state.waiting && !state.closed);
  return offered ? WORKER_OFFER : null;
}
