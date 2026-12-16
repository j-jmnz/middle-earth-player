// The network listener of the online tables (lifecycle.ts, docs/architecture.md, Online session, The connection and presence): one listener serves every open store, `offline` lets each socket go and `online` connects each store that is down.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeAllStores, holdStore, type OnlineStore } from "../../campaign/online";
import { followNetwork } from "./lifecycle";

vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));

const fake = (calls: boolean[]): OnlineStore => ({ network: (up: boolean) => void calls.push(up), stop: () => undefined }) as unknown as OnlineStore;

// A table opened in another file of the run may have started the app's own listener: take it down first.
beforeEach(() => followNetwork(() => () => undefined)());
afterEach(() => closeAllStores());

describe("followNetwork", () => {
  it("tells every open store, starts one listener and stops it", () => {
    const first: boolean[] = [];
    const second: boolean[] = [];
    holdStore("a", () => fake(first));
    holdStore("b", () => fake(second));
    let listener: ((up: boolean) => void) | null = null;
    let removed = 0;
    const stop = followNetwork((on) => {
      listener = on;
      return () => void (removed += 1);
    });
    expect(followNetwork(() => () => undefined)).toBe(stop);
    listener!(false);
    listener!(true);
    expect(first).toEqual([false, true]);
    expect(second).toEqual([false, true]);
    stop();
    expect(removed).toBe(1);
  });

  it("listens to the browser's offline and online events, and removes them", () => {
    const handlers = new Map<string, () => void>();
    const target = { addEventListener: (name: string, run: () => void) => void handlers.set(name, run), removeEventListener: (name: string) => void handlers.delete(name) };
    vi.stubGlobal("window", target);
    const calls: boolean[] = [];
    holdStore("a", () => fake(calls));
    const stop = followNetwork();
    handlers.get("offline")?.();
    handlers.get("online")?.();
    expect(calls).toEqual([false, true]);
    stop();
    expect(handlers.size).toBe(0);
    vi.unstubAllGlobals();
  });
});
