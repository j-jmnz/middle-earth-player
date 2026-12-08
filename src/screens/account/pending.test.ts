// The waiting sign-in (pending.ts): in memory, in the tab's session storage for the web app, or in the phone's secure storage; read without being taken, taken once, dropped when old.
import { describe, expect, it } from "vitest";

import { memoryPending, PENDING_MS, securePending, sessionPending, type PendingSignIn } from "./pending";
import { blockedStorage, memoryStorage } from "./test-io";

const sign: PendingSignIn = { verifier: "v".repeat(43), provider: "google", returnKind: "web", adding: false, startedAt: 10 };

describe("the waiting sign-in", () => {
  it("is held in memory, read without being taken, and taken once", async () => {
    const held = memoryPending(() => 10);
    expect(await held.peek()).toBeNull();
    await held.keep(sign);
    expect(await held.peek()).toEqual(sign);
    expect(await held.take()).toEqual(sign);
    expect(await held.take()).toBeNull();
  });

  it("survives a page that leaves and reloads when it is in the tab's storage, and is taken once", async () => {
    const tab = memoryStorage();
    await sessionPending(() => tab, () => 10).keep(sign);
    const afterReload = sessionPending(() => tab, () => 10);
    expect(await afterReload.peek()).toEqual(sign);
    expect(await afterReload.take()).toEqual(sign);
    expect(tab.items.size).toBe(0);
    expect(await afterReload.take()).toBeNull();
  });

  it("survives the phone's app being ended while the browser is in front: a new store over the same secure storage finds it", async () => {
    const secure = new Map<string, string>();
    const place = { read: async (key: string) => secure.get(key) ?? null, write: async (key: string, value: string) => void secure.set(key, value), remove: async (key: string) => void secure.delete(key) };
    await securePending(place, () => 10).keep(sign);
    const afterRestart = securePending(place, () => 20);
    expect(await afterRestart.peek()).toEqual(sign);
    expect(await afterRestart.take()).toEqual(sign);
    expect(secure.size).toBe(0);
    expect(await afterRestart.take()).toBeNull();
  });

  it("is cleared when it expires, whatever place holds it", async () => {
    const secure = new Map<string, string>();
    const place = { read: async (key: string) => secure.get(key) ?? null, write: async (key: string, value: string) => void secure.set(key, value), remove: async (key: string) => void secure.delete(key) };
    await securePending(place, () => 10).keep(sign);
    expect(await securePending(place, () => 10 + PENDING_MS + 1).peek()).toBeNull();
    expect(secure.size).toBe(0);
  });

  it("reads a damaged record, a missing storage and a blocking one as nothing waiting", async () => {
    const tab = memoryStorage();
    tab.items.set("middle-earth-player.sign-in", JSON.stringify({ verifier: 1 }));
    expect(await sessionPending(() => tab).peek()).toBeNull();
    expect(await sessionPending(() => null).peek()).toBeNull();
    const blocked = sessionPending(() => blockedStorage());
    await blocked.keep(sign);
    expect(await blocked.take()).toBeNull();
  });
});
