// The state of the Remind on Discord control of each table, and the tap that sends (docs/plans/online-multiplayer.md, 14). One small module store holds the last state for each room code, so the table, its row in the list and the
// take-seat panel show the same thing, and a table left and opened again still shows that a reminder went. It is bounded (`KEPT` rooms, the oldest dropped) and holds no text but a state: no name, no address. A reminder is sent
// only by `send`, which only a tap calls: nothing here has a timer, and nothing reads the room's events.
import { useSyncExternalStore } from "react";

import { remindPlayer } from "../../account/api";
import type { AccountIo } from "../../account/io";
import type { RemindAt } from "./at";
import { stateAfter, type RemindState } from "./view";

/** The most tables whose state is kept: a player sits at five hosted tables and a few as a guest. */
const KEPT = 20;
const IDLE: RemindState = { kind: "idle" };
const states = new Map<string, RemindState>();
const listeners = new Set<() => void>();

function put(code: string, state: RemindState): void {
  states.delete(code);
  states.set(code, state);
  for (const old of [...states.keys()].slice(0, Math.max(0, states.size - KEPT))) states.delete(old);
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The state of a table's control, and `send`: asks the server for one reminder when the state lets a tap through. `at` is the round and phase the message names (`at.ts`), or null for none. */
export function useRemind(code: string, io: AccountIo, at: RemindAt | null): { state: RemindState; send: () => void } {
  const state = useSyncExternalStore(subscribe, () => states.get(code) ?? IDLE, () => IDLE);
  const send = (): void => {
    if (states.get(code)?.kind === "sending") return;
    put(code, { kind: "sending" });
    void remindPlayer(io, code, at).then((answer) => put(code, stateAfter(answer)));
  };
  return { state, send };
}

/** Forgets every state (a sign-out, and a test). */
export function forgetReminders(): void {
  states.clear();
  for (const listener of listeners) listener();
}
