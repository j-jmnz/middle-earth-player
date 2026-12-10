// The session store (session.ts): the state is one object that changes only through `set`, and a selector gets a stable value.
import { describe, expect, it } from "vitest";

import { createSessionStore, isSignedIn } from "./session";

describe("the session store", () => {
  it("starts signed out and holds the state that was set, the same object until it changes", () => {
    const store = createSessionStore();
    expect(store.getState().state).toEqual({ kind: "signed-out" });
    const seen: unknown[] = [];
    store.subscribe((value) => seen.push(value.state));
    const state = { kind: "signed-in", label: "Frodo", provider: "discord", providers: ["discord"], expiresAt: 5 } as const;
    store.getState().set(state);
    expect(store.getState().state).toBe(state);
    expect(isSignedIn(store.getState().state)).toBe(true);
    expect(seen).toEqual([state]);
  });

  it("keeps two stores apart, so a test's session never leaks into the app's", () => {
    const one = createSessionStore();
    const two = createSessionStore();
    one.getState().set({ kind: "ended" });
    expect(two.getState().state.kind).toBe("signed-out");
  });
});
