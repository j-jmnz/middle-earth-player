// The notice that a player sat down (docs/architecture.md, Online session, The sat-down notice): what the app shows over any screen and, while the window is hidden, the tab's title and the system notification of the decision
// cue. A small store outside the screens, as the toast is, so it outlives the screen the host was on. One notice at a time: a new one replaces the last. Change 8 raises the same notice for a public table that fills.
import { useSyncExternalStore } from "react";

import { createDecisionNotice, type DecisionNotice } from "../../../ui/notice/decision-notice";

export type SeatNotice = {
  id: number;
  /** The waiting room the notice leads to. */
  code: string;
  title: string;
  body: string;
};

let current: SeatNotice | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
let system: DecisionNotice | null = null;

function publish(next: SeatNotice | null): void {
  current = next;
  for (const listener of listeners) listener();
}

/** Shows the notice over the screen the player is on, and while the window is hidden retitles the tab and, when `notify` and the player allowed it, shows the system notification. */
export function raiseSeatNotice(what: { code: string; title: string; body: string; notify: boolean }): SeatNotice {
  const notice = { id: nextId, code: what.code, title: what.title, body: what.body };
  nextId += 1;
  system ??= createDecisionNotice();
  system.raise({ title: what.title, body: what.body, notify: what.notify });
  publish(notice);
  return notice;
}

/** Hides the notice when it is still the one with this id, and puts the tab's title back. */
export function dismissSeatNotice(id: number): void {
  if (current?.id !== id) return;
  system?.clear();
  publish(null);
}

/** Hides whatever notice shows (the waiting room it leads to opened). */
export function clearSeatNotice(): void {
  system?.clear();
  publish(null);
}

/** Hides the notice when it leads to this waiting room: the player opened it. */
export function clearSeatNoticeFor(code: string): void {
  if (current?.code === code) clearSeatNotice();
}

export const getSeatNotice = (): SeatNotice | null => current;

export function subscribeSeatNotice(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSeatNotice(): SeatNotice | null {
  return useSyncExternalStore(subscribeSeatNotice, getSeatNotice, getSeatNotice);
}
