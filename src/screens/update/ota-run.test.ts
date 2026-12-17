import { beforeEach, describe, expect, it } from "vitest";

import { installStore, START_INSTALL } from "../../ui/update/install";
import { applyOta, checkOta, foundOf, startOta, type OtaHost } from "./ota-run";

const manual = { extra: { versions: { engine: 12, protocol: 2 } } };

function host(change: Partial<OtaHost> = {}): OtaHost & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    enabled: true,
    check: async () => (calls.push("check"), { available: true, manifest: manual }),
    fetch: async () => (calls.push("fetch"), { isNew: true, manifest: manual }),
    reload: async () => void calls.push("reload"),
    ...change,
  };
}

beforeEach(() => installStore.setState(START_INSTALL));

describe("foundOf", () => {
  it("reads the engine and protocol a manifest names, and null for what it lacks", () => {
    expect(foundOf(manual, true)).toEqual({ engine: 12, protocol: 2, ready: true });
    expect(foundOf({ extra: { versions: { engine: -1 } } }, false)).toEqual({ engine: null, protocol: null, ready: false });
    expect(foundOf(undefined, false)).toEqual({ engine: null, protocol: null, ready: false });
  });
});

describe("the over-the-air check", () => {
  it("does nothing, and asks nobody, when the build has no update server", async () => {
    const h = host({ enabled: false });
    startOta(h);
    await checkOta(h, () => 5);
    expect(h.calls).toEqual([]);
    expect(installStore.getState()).toMatchObject({ inApp: false, phase: "idle", asked: false });
  });

  it("only asks: what it finds is left ready for the tap, with the versions it brings, and nothing is downloaded", async () => {
    const h = host();
    startOta(h);
    await checkOta(h, () => 5);
    expect(h.calls).toEqual(["check"]);
    expect(installStore.getState()).toMatchObject({ phase: "ready", asked: true, inApp: true, answeredAt: 5, update: { engine: 12, protocol: 2, ready: true } });
  });

  it("says none when the server has nothing, and failed when the request throws", async () => {
    const none = host({ check: async () => ({ available: false }) });
    startOta(none);
    await checkOta(none, () => 7);
    expect(installStore.getState()).toMatchObject({ phase: "none", asked: true, answeredAt: 7, update: null });
    const broken = host({ check: async () => Promise.reject(new Error("offline")) });
    startOta(broken);
    await checkOta(broken, () => 8);
    expect(installStore.getState()).toMatchObject({ phase: "failed", asked: true });
  });
});

describe("applying an update", () => {
  it("restarts only after the saves step has run, and only when an update is ready", async () => {
    const h = host();
    startOta(h);
    expect(await applyOta(h, () => void h.calls.push("save"))).toBe(false);
    expect(h.calls).toEqual([]);
    await checkOta(h, () => 1);
    expect(h.calls).toEqual(["check"]);
    expect(await applyOta(h, () => void h.calls.push("save"))).toBe(true);
    expect(h.calls).toEqual(["check", "fetch", "save", "reload"]);
  });

  it("does not restart when the download brings nothing new", async () => {
    const h = host({ fetch: async () => ({ isNew: false }) });
    startOta(h);
    await checkOta(h, () => 1);
    expect(await applyOta(h, () => void h.calls.push("save"))).toBe(false);
    expect(h.calls).not.toContain("reload");
    expect(installStore.getState().phase).toBe("none");
  });

  it("does not restart when the save step throws", async () => {
    const h = host();
    startOta(h);
    await checkOta(h, () => 1);
    expect(await applyOta(h, () => Promise.reject(new Error("full")))).toBe(false);
    expect(h.calls).not.toContain("reload");
    expect(installStore.getState().phase).toBe("failed");
  });
});
