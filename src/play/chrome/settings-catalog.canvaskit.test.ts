// The web variant of the settings catalog (settings-catalog.canvaskit.ts): a search finds Check for new versions everywhere but in the web app.
import { afterEach, describe, expect, it, vi } from "vitest";

import * as phone from "./settings-catalog.ts";
import { searchSettings } from "./settings-catalog.canvaskit.ts";
import * as web from "./settings-catalog.canvaskit.ts";
import type { SettingsPlatform } from "./settings-catalog.ts";

// The lines that name the phone's own setting follow the platform (settings-catalog.test.ts).
vi.mock("react-native", () => ({ Platform: { OS: "ios", select: (choices: { ios?: string; default?: string }) => choices.ios ?? choices.default } }));

const COMPUTER: SettingsPlatform = { haptics: false, tableList: true, saves: true, computer: true, sounds: false, music: false };

describe("the settings search on the web", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exports everything the phone's file does", () => {
    expect(Object.keys(web).sort()).toEqual(Object.keys(phone).sort());
  });

  it("finds the release check's switch, and not in the web app", () => {
    expect(searchSettings("new versions", COMPUTER)).toEqual([{ kind: "setting", id: "checkUpdates", home: "about" }]);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    expect(searchSettings("new versions", COMPUTER)).toEqual([]);
    expect(searchSettings("debug", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "debugTools")).toBe(true);
  });

  it("finds Keep screen awake, and not in a web app whose browser has no Screen Wake Lock", () => {
    expect(searchSettings("sleep lock", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "awake")).toBe(true);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    vi.stubGlobal("navigator", {});
    expect(searchSettings("sleep lock", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "awake")).toBe(false);
    vi.stubGlobal("navigator", { wakeLock: {} });
    expect(searchSettings("sleep lock", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "awake")).toBe(true);
    vi.unstubAllGlobals();
  });
});
