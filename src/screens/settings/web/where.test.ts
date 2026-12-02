import { afterEach, describe, expect, it, vi } from "vitest";

describe("where the saves are", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const lines = async (webApp: boolean, coarse: boolean) => {
    vi.resetModules();
    vi.unstubAllEnvs();
    if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(pointer: coarse)" && coarse }));
    return (await import("./backup-note.ts")).restoredLine("a.backup");
  };

  it("says this computer on the desktop, in the dev build and for a mouse", async () => {
    expect(await lines(false, true)).toContain("on this computer");
    expect(await lines(true, false)).toContain("on this computer");
  });

  it("says this device in the web app on a phone or a tablet", async () => {
    expect(await lines(true, true)).toContain("on this device");
  });
});
