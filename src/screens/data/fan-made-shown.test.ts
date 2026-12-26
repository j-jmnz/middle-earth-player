// When the screens offer fan-made content (fan-made.ts, `fanMadeShown`): the web app, and the phone and the desktop app only in a build that lists fan-made pictures to download or bundles them; with neither, as before.
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("../images/fan-made/available");
  vi.unstubAllEnvs();
});

async function shown(options: { webApp: boolean; downloads: boolean; bundled?: boolean }): Promise<boolean> {
  vi.resetModules();
  vi.doMock("../images/fan-made/available", () => ({ fanMadeDownloads: () => options.downloads, fanMadeBundled: () => options.bundled ?? false }));
  vi.unstubAllEnvs();
  if (options.webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
  return (await import("./fan-made")).fanMadeShown();
}

describe("fanMadeShown", () => {
  it("is on in the web app", async () => {
    expect(await shown({ webApp: true, downloads: false })).toBe(true);
  });

  it("is off in the phone and the desktop app while their build lists no fan-made picture", async () => {
    expect(await shown({ webApp: false, downloads: false })).toBe(false);
  });

  it("is on in the phone and the desktop app once their build can download them", async () => {
    expect(await shown({ webApp: false, downloads: true })).toBe(true);
  });

  it("is on in a full build, which bundles them and downloads none", async () => {
    expect(await shown({ webApp: false, downloads: false, bundled: true })).toBe(true);
  });
});
