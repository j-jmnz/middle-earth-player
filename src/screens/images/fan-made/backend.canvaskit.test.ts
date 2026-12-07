// The desktop's backend (backend.canvaskit.ts): only inside the shell, whose `fanMade` object it wraps; the web app, the dev browser and an older shell without the object get none. A picture is read at the page's own origin.
import { afterEach, describe, expect, it, vi } from "vitest";

import { DESKTOP_API } from "../../../ui/web/desktop-api";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const SHA = "a".repeat(64);

async function load(shell: unknown, webApp = false) {
  vi.resetModules();
  vi.stubGlobal(DESKTOP_API, shell);
  vi.stubGlobal("location", { origin: "app://middle-earth-player" });
  if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
  return import("./backend.canvaskit");
}

describe("the desktop's fan-made backend", () => {
  it("is none without the shell, with a shell that has no fan-made members, and in the web app", async () => {
    expect((await load(undefined)).fanBackend).toBeNull();
    expect((await load({ accessibilitySupportEnabled: () => false })).fanBackend).toBeNull();
    expect((await load({ fanMade: { held: () => Promise.resolve({}) } })).fanBackend).toBeNull();
    const shell = { fanMade: { held: vi.fn(), fetch: vi.fn(), remove: vi.fn(), free: vi.fn() } };
    expect((await load(shell, true)).fanBackend).toBeNull();
  });

  it("reads a picture at the page's own origin and passes the shell's answers on", async () => {
    const shell = {
      fanMade: {
        held: vi.fn(() => Promise.resolve({ [SHA]: 1000, "not-a-hash": 5 })),
        fetch: vi.fn((sha: string) => Promise.resolve(sha === SHA ? null : "missing")),
        remove: vi.fn(() => Promise.resolve()),
        free: vi.fn(() => Promise.resolve(123456)),
      },
    };
    const { fanBackend } = await load(shell);
    expect(fanBackend?.uri(SHA)).toBe(`app://middle-earth-player/fan-made/${SHA}`);
    expect(await fanBackend?.held()).toEqual(new Map([[SHA, 1000]]));
    expect(await fanBackend?.fetch(SHA, 1000)).toBeNull();
    expect(await fanBackend?.fetch("b".repeat(64), 1000)).toBe("missing");
    await fanBackend?.remove(SHA);
    expect(shell.fanMade.remove).toHaveBeenCalledWith(SHA);
    expect(await fanBackend?.free()).toBe(123456);
  });

  it("turns a shell that throws or answers oddly into a failure, never a throw", async () => {
    const shell = { fanMade: { held: vi.fn(), fetch: vi.fn(() => Promise.reject(new Error("ipc"))), remove: vi.fn(), free: vi.fn(() => Promise.reject(new Error("ipc"))) } };
    const { fanBackend, failureOfAnswer } = await load(shell);
    expect(await fanBackend?.fetch(SHA, 1000)).toBe("failed");
    expect(await fanBackend?.free()).toBeNull();
    expect(failureOfAnswer(null)).toBeNull();
    expect(failureOfAnswer("no-room")).toBe("no-room");
    expect(failureOfAnswer("something else")).toBe("failed");
    expect(failureOfAnswer(7)).toBe("failed");
  });
});
