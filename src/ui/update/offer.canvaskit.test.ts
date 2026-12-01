// The web variant of the release offer (offer.canvaskit.ts): the phone's answers everywhere, none in the web app's build.
import { afterEach, describe, expect, it, vi } from "vitest";

import * as phone from "./offer.ts";
import { checksFor, manualLine, offerOf } from "./offer.canvaskit.ts";
import * as web from "./offer.canvaskit.ts";
import { releaseChecksOffered } from "../web/release-checks.ts";

const found = { checkedAt: 1, latest: { version: "0.5.0", publishedAt: null }, dismissed: null };

describe("the release offer on the web", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exports everything the phone's file does", () => {
    expect(Object.keys(web).sort()).toEqual(Object.keys(phone).sort());
  });

  it("keeps the phone's rules in the desktop and the browser dev builds", () => {
    expect(releaseChecksOffered()).toBe(true);
    expect(checksFor("0.4.2")).toBe(true);
    expect(checksFor("0.0.0")).toBe(false);
    expect(offerOf(found, "0.4.2", true)).toBe("0.5.0");
    expect(offerOf(found, "0.4.2", false)).toBeNull();
    expect(manualLine("idle", null, false)).toBe("This build is not a release, so it does not check.");
  });

  it("never checks and names no version in the web app's build", () => {
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    expect(releaseChecksOffered()).toBe(false);
    expect(checksFor("0.4.2")).toBe(false);
    expect(offerOf(found, "0.4.2", true)).toBeNull();
    expect(manualLine("idle", null, false)).toBeNull();
  });
});
