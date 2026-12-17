// The live flag's gate (host.ts): a seam for the tests, the constant otherwise, and the constant is true now that the stats server exists; and the released-build gate, which the web app passes too.
import { describe, expect, it, vi } from "vitest";

import { checksFor as webChecksFor } from "../../ui/update/offer.canvaskit";
import { releasedBuild, STATS_SERVER_LIVE, statsLive } from "./host";

describe("statsLive", () => {
  it("takes the seam when one is given, whichever way, and the constant otherwise", () => {
    expect(statsLive(true)).toBe(true);
    expect(statsLive(false)).toBe(false);
    expect(statsLive()).toBe(STATS_SERVER_LIVE);
  });
});

describe("releasedBuild", () => {
  it("is true for a released version and false for a development build's 0.0.0 or no version", () => {
    expect(releasedBuild("1.4.2")).toBe(true);
    expect(releasedBuild("0.0.1")).toBe(true);
    expect(releasedBuild("0.0.0")).toBe(false);
    expect(releasedBuild("dev")).toBe(false);
  });

  it("stays true in the web app's build, where the update check is off", () => {
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    try {
      // The web app checks for no release, which once kept it from sending the count signal at all.
      expect(webChecksFor("1.4.2")).toBe(false);
      expect(releasedBuild("1.4.2")).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
