// One field of an online store's snapshot, read with `useSyncExternalStore` (docs/architecture.md, Online session, The screens). `pick` is a module-level function, so the store hands the same selector back on every render and
// the screen re-renders only when its field changes.
import { useSyncExternalStore } from "react";

import type { OnlineSnapshot, OnlineStore } from "../../campaign/online";

export function useStoreValue<T>(store: OnlineStore, pick: (snapshot: OnlineSnapshot) => T): T {
  const selected = store.select(pick);
  return useSyncExternalStore(selected.subscribe, selected.getSnapshot);
}

export const presenceOfSnapshot = (snapshot: OnlineSnapshot) => snapshot.presence;
export const roomOf = (snapshot: OnlineSnapshot) => snapshot.room;
export const openHandsOf = (snapshot: OnlineSnapshot) => snapshot.openHands;
export const statusOfSnapshot = (snapshot: OnlineSnapshot) => snapshot.status;
export const seatOfSnapshot = (snapshot: OnlineSnapshot) => snapshot.seat;
export const blockedOf = (snapshot: OnlineSnapshot) => snapshot.blocked;
export const failedOf = (snapshot: OnlineSnapshot) => snapshot.failed;
export const canActOf = (snapshot: OnlineSnapshot) => snapshot.canAct;
export const whyNotOf = (snapshot: OnlineSnapshot) => snapshot.whyNot;
export const shownOf = (snapshot: OnlineSnapshot) => snapshot.shown;
export const reportableOf = (snapshot: OnlineSnapshot) => snapshot.reportable;
export const canSendSeatOf = (snapshot: OnlineSnapshot) => snapshot.canSendSeat;
export const canCloseOf = (snapshot: OnlineSnapshot) => snapshot.canClose;
export const noticeOf = (snapshot: OnlineSnapshot) => snapshot.notice;
export const canHandOverOf = (snapshot: OnlineSnapshot) => snapshot.canHandOver;
export const watchersOf = (snapshot: OnlineSnapshot) => snapshot.watchers;
export const spectatorCountOf = (snapshot: OnlineSnapshot) => snapshot.spectators;
export const watchingOf = (snapshot: OnlineSnapshot) => snapshot.watching;
export const spectatorsOnOf = (snapshot: OnlineSnapshot) => snapshot.room?.options.spectators ?? false;
export const appliedOf = (snapshot: OnlineSnapshot) => snapshot.applied;
