// The web app's screen lock (wake-lock.ts): taken on a hold, taken again when the page is shown after the browser let go, released once, and never left held after a release.
import { describe, expect, it } from "vitest";

import { holdWakeLock, type LockHost, type Sentinel } from "./wake-lock.ts";

function fakeHost() {
  const state = { visible: true, requests: 0, refuse: false, listeners: new Set<() => void>(), locks: [] as { released: number; fire: () => void }[] };
  const host: LockHost = {
    request: () => {
      state.requests += 1;
      if (state.refuse) return Promise.reject(new Error("not allowed"));
      const handlers: (() => void)[] = [];
      const lock = { released: 0, fire: () => handlers.forEach((handler) => handler()) };
      state.locks.push(lock);
      const sentinel: Sentinel = {
        release: () => {
          lock.released += 1;
          return Promise.resolve();
        },
        addEventListener: (_type, listener) => void handlers.push(listener),
      };
      return Promise.resolve(sentinel);
    },
    visible: () => state.visible,
    onShown: (listener) => {
      state.listeners.add(listener);
      return () => void state.listeners.delete(listener);
    },
  };
  const show = () => {
    state.visible = true;
    [...state.listeners].forEach((listener) => listener());
  };
  return { state, host, show };
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("holdWakeLock", () => {
  it("takes the lock at once and releases it on release", async () => {
    const { state, host } = fakeHost();
    const release = holdWakeLock(host);
    await settle();
    expect(state.requests).toBe(1);
    release();
    expect(state.locks[0]?.released).toBe(1);
    release();
    expect(state.locks[0]?.released).toBe(1);
    expect(state.listeners.size).toBe(0);
  });

  it("takes it again when the page is shown after the browser let it go", async () => {
    const { state, host, show } = fakeHost();
    holdWakeLock(host);
    await settle();
    state.visible = false;
    state.locks[0]?.fire();
    show();
    await settle();
    expect(state.requests).toBe(2);
  });

  it("does not ask again while the lock is held, or while the page is hidden", async () => {
    const { state, host, show } = fakeHost();
    holdWakeLock(host);
    await settle();
    show();
    expect(state.requests).toBe(1);
    state.locks[0]?.fire();
    state.visible = false;
    state.listeners.forEach((listener) => listener());
    expect(state.requests).toBe(1);
  });

  it("does not start while the page is hidden, and starts when it is shown", async () => {
    const { state, host, show } = fakeHost();
    state.visible = false;
    holdWakeLock(host);
    expect(state.requests).toBe(0);
    show();
    await settle();
    expect(state.requests).toBe(1);
  });

  it("releases a lock that arrives after the hold was released", async () => {
    const { state, host } = fakeHost();
    const release = holdWakeLock(host);
    release();
    await settle();
    expect(state.locks[0]?.released).toBe(1);
  });

  it("leaves a refused request, and tries again at the next show", async () => {
    const { state, host, show } = fakeHost();
    state.refuse = true;
    holdWakeLock(host);
    await settle();
    state.refuse = false;
    show();
    await settle();
    expect(state.requests).toBe(2);
    expect(state.locks).toHaveLength(1);
  });
});
