// The device's account record (stored.ts, token-store.ts, token-store.native.ts): it round-trips, a damaged record reads as empty, a browser that blocks storage keeps nothing, and the
// phone's store goes through the system's secure storage, never user.db.
import { describe, expect, it, vi } from "vitest";

import { EMPTY_STORED, parseStored } from "./stored";
import { storageTokenStore } from "./token-store";
import { blockedStorage, memoryStorage } from "./test-io";


describe("the web and desktop token store", () => {
  it("keeps the fields that were merged and forgets them on clear", async () => {
    const storage = memoryStorage();
    const store = storageTokenStore(() => storage);
    expect(await store.read()).toEqual(EMPTY_STORED);
    await store.merge({ token: "t", label: "frodo", provider: "google", providers: ["google"], expiresAt: 5 });
    const next = await store.merge({ revision: "r1", marker: "m", uploadedAt: 9, auto: true });
    expect(next).toMatchObject({ token: "t", label: "frodo", revision: "r1", auto: true });
    expect(await store.read()).toEqual(next);
    await store.clear();
    expect(await store.read()).toEqual(EMPTY_STORED);
    expect(storage.items.size).toBe(0);
  });

  it("reads a damaged or foreign record as empty and a bad field as its default", () => {
    expect(parseStored("not json")).toEqual(EMPTY_STORED);
    expect(parseStored("[1]")).toEqual(EMPTY_STORED);
    expect(parseStored(JSON.stringify({ token: 5, provider: "github", providers: ["google", "google"], auto: "yes", revision: "r" }))).toEqual({ ...EMPTY_STORED, revision: "r" });
  });

  it("keeps nothing and reads empty when the storage throws or is missing, and refuses to say it kept a token", async () => {
    const blocked = storageTokenStore(() => blockedStorage());
    expect(await blocked.read()).toEqual(EMPTY_STORED);
    await expect(blocked.merge({ token: "t" })).rejects.toThrow();
    await expect(blocked.clear()).resolves.toBeUndefined();
    const none = storageTokenStore(() => null);
    expect(await none.read()).toEqual(EMPTY_STORED);
    await expect(none.merge({ token: "t" })).rejects.toThrow();
  });
});

describe("the phone's token store", () => {
  it("goes through expo-secure-store under one key", async () => {
    const kept = new Map<string, string>();
    vi.doMock("expo-secure-store", () => ({
      getItemAsync: async (key: string) => kept.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => void kept.set(key, value),
      deleteItemAsync: async (key: string) => void kept.delete(key),
    }));
    const { deviceTokenStore } = await import("./token-store.native");
    await deviceTokenStore.merge({ token: "secret", label: "Frodo", provider: "discord", providers: ["discord"], expiresAt: 5 });
    expect([...kept.keys()]).toEqual(["middle-earth-player.account"]);
    expect((await deviceTokenStore.read()).token).toBe("secret");
    await deviceTokenStore.clear();
    expect(kept.size).toBe(0);
    vi.doUnmock("expo-secure-store");
  });
});
