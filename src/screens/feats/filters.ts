// The choices of a family's page (docs/design-system-feats.md, A family's page): Show (All, Earned or Not earned) and the view (Grid or List). Each lasts while the app runs and is not saved, so each is one
// module store a screen reads with `useSyncExternalStore`; leaving a page keeps them (the player comes back to the list they set), and a page opened later starts from them.
import { useSyncExternalStore } from "react";

import type { ShowOption, ViewOption } from "./words";

type Choice<T> = { use: () => T; set: (next: T) => void };

function choiceStore<T>(first: T): Choice<T> {
  let state = first;
  const listeners = new Set<() => void>();
  const get = (): T => state;
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    use: () => useSyncExternalStore(subscribe, get, get),
    set: (next) => {
      state = next;
      for (const listener of listeners) listener();
    },
  };
}

const show = choiceStore<ShowOption>("all");
const view = choiceStore<ViewOption>("grid");

export const useShow = show.use;
export const setShow = show.set;
export const useView = view.use;
export const setView = view.set;
