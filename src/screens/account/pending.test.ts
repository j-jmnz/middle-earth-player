// The waiting sign-in (pending.ts): in memory, or in the tab's session storage for the web app, taken once.
import { describe, expect, it } from "vitest";

import { memoryPending, sessionPending, type PendingSignIn } from "./pending";
import { blockedStorage, memoryStorage } from "./test-io";

const sign: PendingSignIn = { verifier: "v".repeat(43), provider: "google", returnKind: "web", adding: false, startedAt: 10 };


describe("the waiting sign-in", () => {
  it("is held in memory, read without being taken, and taken once", () => {
    const held = memoryPending();
    expect(held.peek()).toBeNull();
    held.keep(sign);
    expect(held.peek()).toEqual(sign);
    expect(held.take()).toEqual(sign);
    expect(held.take()).toBeNull();
  });

  it("survives a page that leaves and reloads when it is in the tab's storage, and is taken once", () => {
    const tab = memoryStorage();
    sessionPending(() => tab).keep(sign);
    const afterReload = sessionPending(() => tab);
    expect(afterReload.peek()).toEqual(sign);
    expect(afterReload.take()).toEqual(sign);
    expect(tab.items.size).toBe(0);
    expect(afterReload.take()).toBeNull();
  });

  it("reads a damaged record, a missing storage and a blocking one as nothing waiting", () => {
    const tab = memoryStorage();
    tab.items.set("middle-earth-player.sign-in", JSON.stringify({ verifier: 1 }));
    expect(sessionPending(() => tab).peek()).toBeNull();
    expect(sessionPending(() => null).peek()).toBeNull();
    const blocked = sessionPending(() => blockedStorage());
    blocked.keep(sign);
    expect(blocked.take()).toBeNull();
  });
});
