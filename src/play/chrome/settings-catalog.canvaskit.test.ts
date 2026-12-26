// The web variant of the settings catalog (settings-catalog.canvaskit.ts): a search finds Check for updates everywhere but in the web app.
import { afterEach, describe, expect, it, vi } from "vitest";

import * as phone from "./settings-catalog.ts";
import { searchSettings } from "./settings-catalog.canvaskit.ts";
import * as web from "./settings-catalog.canvaskit.ts";
import type { SettingsPlatform } from "./settings-catalog.ts";

// The lines that name the phone's own setting follow the platform (settings-catalog.test.ts).
vi.mock("react-native", () => ({ Platform: { OS: "ios", select: (choices: { ios?: string; default?: string }) => choices.ios ?? choices.default } }));

const COMPUTER: SettingsPlatform = { haptics: false, tableList: true, saves: true, storage: false, computer: true, sounds: false, music: false, mouse: true };

describe("the settings search on the web", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exports everything the phone's file does", () => {
    expect(Object.keys(web).sort()).toEqual(Object.keys(phone).sort());
  });

  it("finds the release check's switch, and not in the web app", () => {
    expect(searchSettings("new versions", COMPUTER)).toEqual([{ kind: "setting", id: "checkUpdates", home: "updates" }]);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    expect(searchSettings("new versions", COMPUTER)).toEqual([]);
    expect(searchSettings("debug", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "debugTools")).toBe(true);
  });

  it("finds Keep screen on, and not in a web app whose browser has no Screen Wake Lock", () => {
    expect(searchSettings("sleep lock", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "awake")).toBe(true);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    vi.stubGlobal("navigator", {});
    expect(searchSettings("sleep lock", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "awake")).toBe(false);
    vi.stubGlobal("navigator", { wakeLock: {} });
    expect(searchSettings("sleep lock", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "awake")).toBe(true);
    vi.unstubAllGlobals();
  });

  it("finds the Saves page by the install words in the web app only, and by its backup words everywhere", () => {
    const saves = { kind: "category", id: "saves" };
    expect(searchSettings("install", COMPUTER)).toEqual([]);
    expect(searchSettings("backup", COMPUTER)).toContainEqual(saves);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    for (const query of ["install", "home screen", "Home Screen", "backup", "restore"]) expect(searchSettings(query, COMPUTER), query).toContainEqual(saves);
    for (const query of ["pictures", "download", "offline", "storage", "install fog"]) expect(searchSettings(query, COMPUTER), query).not.toContainEqual(saves);
  });

  // The Online save group is on the Saves page (docs/architecture.md, Accounts): its words find the page while the account server is live (the page's line in the list keeps its summary and does not name the account), and not before.
  it("finds the Saves page by the online save's words where the platform says the account server is live, and by none of them before", () => {
    const saves = { kind: "category", id: "saves" };
    for (const query of ["account", "sign in", "online", "cloud", "google", "discord", "sync"]) {
      expect(searchSettings(query, { ...COMPUTER, accounts: true }), query).toContainEqual(saves);
      expect(searchSettings(query, COMPUTER), query).not.toContainEqual(saves);
      expect(searchSettings(query, { ...COMPUTER, accounts: false }), query).not.toContainEqual(saves);
    }
  });

  it("finds Storage by the download words where the platform shows it, and never Saves by them", () => {
    const storage = { kind: "category", id: "storage" };
    const webApp: SettingsPlatform = { ...COMPUTER, storage: true };
    for (const query of ["pictures", "download", "offline", "storage", "music", "booklets", "space"]) {
      expect(searchSettings(query, webApp), query).toContainEqual(storage);
      expect(searchSettings(query, COMPUTER), query).not.toContainEqual(storage);
    }
    expect(searchSettings("backup", webApp)).not.toContainEqual(storage);
    expect(searchSettings("pictures", webApp)).not.toContainEqual({ kind: "category", id: "saves" });
  });

  it("finds Appearance by the full screen words in the desktop app only", () => {
    const look = { kind: "category", id: "look" };
    expect(searchSettings("full screen", COMPUTER)).not.toContainEqual(look);
    vi.stubGlobal("middleEarthDesktop", { fullScreen: () => false, setFullScreen: () => undefined, onFullScreenChanged: () => () => undefined });
    for (const query of ["full screen", "Fullscreen", "windowed", "F11", "menu bar", "exit"]) expect(searchSettings(query, COMPUTER), query).toContainEqual(look);
    for (const query of ["full screen fog", "ee"]) expect(searchSettings(query, COMPUTER), query).not.toContainEqual(look);
    vi.unstubAllGlobals();
  });

  it("draws no Check for updates row in the web app, and no Keep screen on row without the Screen Wake Lock", () => {
    expect(web.rowsFor(["checkUpdates", "awake"], COMPUTER)).toEqual(["checkUpdates", "awake"]);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    vi.stubGlobal("navigator", {});
    expect(web.rowsFor(["checkUpdates", "awake", "music"], { ...COMPUTER, music: true })).toEqual(["music"]);
    vi.stubGlobal("navigator", { wakeLock: {} });
    expect(web.rowsFor(["checkUpdates", "awake"], COMPUTER)).toEqual(["awake"]);
    vi.unstubAllGlobals();
  });

  it("draws Show the full card, and finds it by hover", () => {
    expect(web.rowsFor(["tableLook", "fullCard"], COMPUTER)).toEqual(["tableLook", "fullCard"]);
    expect(searchSettings("hover", COMPUTER).some((hit) => hit.kind === "setting" && hit.id === "fullCard")).toBe(true);
  });

  it("groups the table's panel with its own rowsFor", () => {
    expect(web.panelGroupsFor({ ...COMPUTER, music: true }, false).map((group) => [group.id, ...group.rows])).toEqual([
      ["display", "tableLook", "portraitSize", "scale", "sphereTally", "fullCard"],
      ["pace", "speed", "revealSpeed", "revealWait", "spotlight", "confirmTime"],
      ["help", "guide", "timingTips"],
      ["sound", "music", "musicVolume", "musicSource", "scenarioMusic"],
      ["performance", "quality", "fog"],
    ]);
    // The web draws no Vibration row, so the group is headed Sound.
    expect(web.panelGroupsFor({ ...COMPUTER, music: true }, false).find((group) => group.id === "sound")?.title).toBe("Sound");
  });

  it("never lists Pause other apps' audio, whatever the pointer", () => {
    const phoneLike: SettingsPlatform = { ...COMPUTER, computer: false, sounds: true, music: true };
    expect(web.shown("stopOtherAudio", phoneLike)).toBe(false);
    expect(web.rowsFor(["music", "stopOtherAudio"], phoneLike)).toEqual(["music"]);
    expect(searchSettings("spotify", phoneLike).some((hit) => hit.kind === "setting" && hit.id === "stopOtherAudio")).toBe(false);
  });
});
