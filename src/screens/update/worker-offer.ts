// The web app's update offer (docs/architecture.md, Web app): the update ribbon (ribbon.canvaskit.tsx) shows it while a newer service worker waits. The hook also registers the worker
// after the first paint (src/ui/web/worker-updates.ts has the rules) and tells it whether a game is on screen, since the page never reloads under one. Web only: no other build calls it.
import { useEffect } from "react";
import { useStore } from "zustand";

import { browserHost, setGameOnScreen, startWorkerUpdates, WORKER_OFFER, workerUpdates } from "../../ui/web/worker-updates";
import { savedToStorage } from "../data/web/saved";
import { webAppBuild } from "../nav/webapp";

/** The offer to show, or null: a newer worker waits, the player has not closed the ribbon, and nothing the page would lose is open (`holding`). */
export function workerOfferFor(waiting: boolean, closed: boolean, holding: boolean): string | null {
  return waiting && !closed && !holding ? WORKER_OFFER : null;
}

/**
 * The offer to show, or null. `holding` is true while a game is in the navigation stack or the deck editor has changes it has not saved: a reload would lose them, so the
 * ribbon stays away and a reload from another window waits (src/ui/web/worker-updates.ts). Registers the worker in the web app's build.
 */
export function useWorkerOffer(holding: boolean): string | null {
  useEffect(() => {
    if (!webAppBuild()) return;
    return startWorkerUpdates(browserHost(savedToStorage), (message) => console.warn(message));
  }, []);
  useEffect(() => {
    setGameOnScreen(holding);
  }, [holding]);
  const waiting = useStore(workerUpdates, (state) => state.waiting);
  const closed = useStore(workerUpdates, (state) => state.closed);
  return workerOfferFor(waiting, closed, holding);
}
