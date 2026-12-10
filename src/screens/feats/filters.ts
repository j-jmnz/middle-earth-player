// The Feats screen's filters and folds (docs/design-system-feats.md, Feats screen): Show, Kind, the tiers whose Show more was pressed and whether the closed Nightmare row was opened. They last while the app
// runs and are not saved, so they are one module store a screen reads with `useSyncExternalStore`; leaving the screen keeps Show and Kind (the player comes back to the list they set) and ends the rest.
import { useSyncExternalStore } from "react";

import type { Tier } from "../../campaign/feats/catalogue";
import type { KindOption, ShowOption } from "./words";

export type FeatFilters = { show: ShowOption; kind: KindOption; expanded: ReadonlySet<Tier>; nightmareOpen: boolean };

const START: FeatFilters = { show: "all", kind: "every", expanded: new Set(), nightmareOpen: false };
let state: FeatFilters = START;
const listeners = new Set<() => void>();

function publish(next: FeatFilters): void {
  state = next;
  for (const listener of listeners) listener();
}

export const getFilters = (): FeatFilters => state;

export function subscribeFilters(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useFilters = (): FeatFilters => useSyncExternalStore(subscribeFilters, getFilters, getFilters);

export const setShow = (show: ShowOption): void => publish({ ...state, show });
export const setKind = (kind: KindOption): void => publish({ ...state, kind });
export const clearFilters = (): void => publish({ ...state, show: "all", kind: "every" });
export const expandTier = (tier: Tier): void => publish({ ...state, expanded: new Set([...state.expanded, tier]) });
export const openNightmare = (): void => publish({ ...state, nightmareOpen: true });

/** The folds end when the player leaves the screen: Show more and the Nightmare row start closed again. */
export function endFolds(): void {
  if (state.expanded.size === 0 && !state.nightmareOpen) return;
  publish({ ...state, expanded: new Set(), nightmareOpen: false });
}

/** Everything back to the start (a test). */
export function resetFilters(): void {
  publish(START);
}
