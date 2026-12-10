// What the Saves page knows about the sign-in, in a small store only that page subscribes to (docs/architecture.md, Accounts). The state changes in sign-in-run.ts and api.ts; a screen only
// reads it. A selector returns a field or the whole state, which is the same object until the state changes.
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";

import type { Provider, SaveFacts } from "./facts";
import type { ReturnKind } from "./pending";

export type SessionState =
  | { kind: "signed-out" }
  /** The session was refused (it ended, or the server no longer knows it): the Saves page says so, and the token is gone. */
  | { kind: "ended" }
  /** The browser is open at the provider. `adding` is a second provider for the account that is signed in. `returnKind` says how the page gets the claim: from the address, or typed. */
  | { kind: "signing-in"; provider: Provider; returnKind: ReturnKind; adding: boolean }
  /** The provider's identity has an account of its own: the player says which online save stays (`join`). */
  | { kind: "joining"; ticket: string; expiresAt: number; label: string; provider: Provider; providers: readonly Provider[]; mine: SaveFacts | null; other: SaveFacts | null }
  | { kind: "signed-in"; label: string; provider: Provider; providers: readonly Provider[]; expiresAt: number };

export type SessionStore = StoreApi<{ state: SessionState; set: (state: SessionState) => void }>;

export function createSessionStore(): SessionStore {
  return createStore<{ state: SessionState; set: (state: SessionState) => void }>()((set) => ({ state: { kind: "signed-out" }, set: (state) => set({ state }) }));
}

/** The app's one session store. */
export const sessionStore: SessionStore = createSessionStore();

/** The session state, or a part of it. */
export function useSession<T>(select: (state: SessionState) => T): T {
  return useStore(sessionStore, (store) => select(store.state));
}

export const isSignedIn = (state: SessionState): state is Extract<SessionState, { kind: "signed-in" }> => state.kind === "signed-in";
