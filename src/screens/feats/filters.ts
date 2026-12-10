// The Show choice of a family's page (docs/design-system-feats.md, A family's page): All, Earned or Not earned. It lasts while the app runs and is not saved, so it is one module store a screen reads with
// `useSyncExternalStore`; leaving a page keeps it (the player comes back to the list they set), and a page opened later starts from it.
import { useSyncExternalStore } from "react";

import type { ShowOption } from "./words";

let state: ShowOption = "all";
const listeners = new Set<() => void>();

export const getShow = (): ShowOption => state;

export function subscribeShow(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useShow = (): ShowOption => useSyncExternalStore(subscribeShow, getShow, getShow);

export function setShow(show: ShowOption): void {
  state = show;
  for (const listener of listeners) listener();
}
