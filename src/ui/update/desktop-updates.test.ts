import { afterEach, describe, expect, it } from "vitest";

import { desktopUpdates, parseDesktopUpdate } from "./desktop-updates";

describe("parseDesktopUpdate", () => {
  it("reads the shell's state and drops what is not a state", () => {
    expect(parseDesktopUpdate({ enabled: true, phase: "downloading", version: "1.5.0", engine: 12, protocol: 1, checkedAt: 5, progress: 0.5 })).toEqual({ enabled: true, phase: "downloading", version: "1.5.0", engine: 12, protocol: 1, checkedAt: 5, progress: 0.5 });
    expect(parseDesktopUpdate({ phase: "idle" })).toEqual({ enabled: false, phase: "idle", version: null, engine: null, protocol: null, checkedAt: null, progress: null });
    expect(parseDesktopUpdate({ phase: "weird" })).toBeNull();
    expect(parseDesktopUpdate({ phase: "ready", progress: 4 })?.progress).toBeNull();
    expect(parseDesktopUpdate(null)).toBeNull();
    expect(parseDesktopUpdate("x")).toBeNull();
  });
});

describe("desktopUpdates", () => {
  afterEach(() => Reflect.deleteProperty(globalThis, "middleEarthDesktop"));

  it("is null in a browser and in a shell that lacks the calls", () => {
    expect(desktopUpdates()).toBeNull();
    (globalThis as Record<string, unknown>)["middleEarthDesktop"] = { updates: { state: () => null } };
    expect(desktopUpdates()).toBeNull();
  });

  it("is the shell's object when it has all four calls", () => {
    const updates = { state: () => null, check: () => null, apply: () => null, onChanged: () => () => undefined };
    (globalThis as Record<string, unknown>)["middleEarthDesktop"] = { updates };
    expect(desktopUpdates()).toBe(updates);
  });
});
