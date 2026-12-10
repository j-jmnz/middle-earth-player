// The device's account record (stored.ts, token-store.ts, token-store.native.ts): it round-trips, a damaged record reads as empty, a browser that blocks storage keeps nothing, and the
// phone's store goes through the system's secure storage, never user.db.
import { afterEach, describe, expect, it, vi } from "vitest";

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
  // The Keychain (`kept`) outlives an uninstall; the app's own folder (`files`) does not.
  async function phone() {
    const kept = new Map<string, string>();
    const files = new Set<string>();
    const options: unknown[] = [];
    vi.resetModules();
    vi.doMock("expo-secure-store", () => ({
      AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
      getItemAsync: async (key: string, option: unknown) => (options.push(option), kept.get(key) ?? null),
      setItemAsync: async (key: string, value: string, option: unknown) => void (options.push(option), kept.set(key, value)),
      deleteItemAsync: async (key: string, option: unknown) => void (options.push(option), kept.delete(key)),
    }));
    vi.doMock("expo-file-system", () => ({
      Paths: { document: "doc" },
      File: class {
        readonly path: string;
        constructor(folder: string, name: string) {
          this.path = `${folder}/${name}`;
        }
        get exists(): boolean {
          return files.has(this.path);
        }
        create(): void {
          files.add(this.path);
        }
      },
    }));
    const { deviceTokenStore } = await import("./token-store.native");
    return { kept, files, options, deviceTokenStore };
  }

  afterEach(() => {
    vi.doUnmock("expo-secure-store");
    vi.doUnmock("expo-file-system");
  });

  it("goes through expo-secure-store under one key, kept for this device only", async () => {
    const { kept, options, deviceTokenStore } = await phone();
    await deviceTokenStore.merge({ token: "secret", label: "Frodo", provider: "discord", providers: ["discord"], expiresAt: 5 });
    expect([...kept.keys()]).toEqual(["middle-earth-player.account"]);
    expect((await deviceTokenStore.read()).token).toBe("secret");
    await deviceTokenStore.clear();
    expect(kept.size).toBe(0);
    expect(options.length).toBeGreaterThan(3);
    expect(options.every((option) => JSON.stringify(option) === JSON.stringify({ keychainAccessible: 1 }))).toBe(true);
  });

  it("drops a record the Keychain kept after the app was deleted and installed again, including its switch", async () => {
    const { kept, files, deviceTokenStore } = await phone();
    await deviceTokenStore.merge({ token: "secret", revision: "r1", marker: "m", auto: true });
    expect((await deviceTokenStore.read()).revision).toBe("r1");
    // An uninstall deletes the app's folder, and the Keychain item stays.
    files.clear();
    expect(kept.size).toBe(1);
    expect(await deviceTokenStore.read()).toEqual(EMPTY_STORED);
    expect(kept.size).toBe(0);
    // The new install signs in again and keeps its record.
    await deviceTokenStore.merge({ token: "new" });
    expect((await deviceTokenStore.read()).token).toBe("new");
  });
});
