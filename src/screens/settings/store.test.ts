// The table's settings in user.db (src/screens/settings/store.ts): read once, every change written back, and a row that
// cannot be read neither stops the app nor swallows the next change.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { DEFAULT_SETTINGS, parseSettings, restoreDefaults, tableSettings } from "../../ui/table-settings";
import { bindTableSettings, readTableSettings } from "./store.ts";

// react-native does not load in Node. The settings store reads the screen from it for a profile with no stored interface size (settings/device-scale.ts):
// a computer's here, as in store.canvaskit.test.ts, so every file of a worker gives the same one.
vi.mock("react-native", () => ({ Dimensions: { get: () => ({ width: 1920, height: 1080 }) } }));

const PHONE = { width: 390, height: 844 };

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, user: drizzle(sqlite) };
}

afterEach(() => tableSettings.getState().hydrate(DEFAULT_SETTINGS));

describe("the interface size of a profile that has stored none", () => {
  it("is Small on a phone, upright or on its side, and Medium on a tablet or a computer", () => {
    const { user } = openUser();
    expect(readTableSettings(user, PHONE).uiScale).toBe("small");
    expect(readTableSettings(user, { width: 844, height: 390 }).uiScale).toBe("small");
    expect(readTableSettings(user, { width: 820, height: 1180 }).uiScale).toBe("medium");
    expect(readTableSettings(user, { width: 1920, height: 1080 }).uiScale).toBe("medium");
  });

  it("is stored with the next change, and a stored size is kept on a phone", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('table', '{"stopsOn":true}')`);
    const stop = bindTableSettings(user, () => undefined, PHONE);
    expect(tableSettings.getState().settings.uiScale).toBe("small");
    tableSettings.getState().update({ haptics: false });
    stop();
    expect(readTableSettings(user, { width: 1920, height: 1080 }).uiScale).toBe("small");
    sqlite.exec(`UPDATE settings SET value = '{"uiScale":"medium"}' WHERE key = 'table'`);
    expect(readTableSettings(user, PHONE).uiScale).toBe("medium");
  });
});

describe("table settings in user.db", () => {
  it("loads the stored row and writes each change back", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('table', '{"stopsOn":true}')`);
    const warnings: string[] = [];
    const stop = bindTableSettings(user, (message) => warnings.push(message));
    expect(tableSettings.getState().settings.stopsOn).toBe(true);
    tableSettings.getState().update({ guide: false, animationSpeed: "quick", spotlight: false });
    expect(readTableSettings(user)).toMatchObject({ stopsOn: true, guide: false, animationSpeed: "quick", spotlight: false });
    stop();
    expect(warnings).toEqual([]);
  });

  it("keeps the defaults when the row cannot be read, says so, and saves the next change over it", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('table', 'not json')`);
    const warnings: string[] = [];
    const stop = bindTableSettings(user, (message) => warnings.push(message));
    expect(tableSettings.getState().settings).toEqual(DEFAULT_SETTINGS);
    expect(warnings).toHaveLength(1);
    tableSettings.getState().update({ stopsOn: true });
    expect(readTableSettings(user).stopsOn).toBe(true);
    stop();
  });

  it("gives an old row that lacks the new keys their defaults", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('table', '{"guide":false,"animationSpeed":"quick","spotlight":false}')`);
    const stop = bindTableSettings(user, () => {});
    // The reveals keep the Animation speed they played at before they had a speed of their own.
    expect(tableSettings.getState().settings).toEqual({ ...DEFAULT_SETTINGS, guide: false, animationSpeed: "quick", revealSpeed: "quick", spotlight: false });
    stop();
  });

  it("keeps the Encounter reveal speed and After each reveal apart from the Animation speed", () => {
    expect(parseSettings({ animationSpeed: "quick", revealSpeed: "slow", revealWait: "tap" })).toMatchObject({ animationSpeed: "quick", revealSpeed: "slow", revealWait: "tap" });
    expect(parseSettings({ animationSpeed: "slow" })).toMatchObject({ revealSpeed: "slow", revealWait: "auto" });
    expect(parseSettings({ revealSpeed: "fast", revealWait: "always" })).toMatchObject({ revealSpeed: "normal", revealWait: "auto" });
  });

  it("round-trips the uiScale, haptics, reduceMotion, keepAwake and theme keys", () => {
    const { user } = openUser();
    const stop = bindTableSettings(user, () => {});
    tableSettings.getState().update({ uiScale: "large", haptics: false, reduceMotion: "always", keepAwake: false, theme: "system" });
    expect(readTableSettings(user)).toMatchObject({ uiScale: "large", haptics: false, reduceMotion: "always", keepAwake: false, theme: "system" });
    stop();
  });
});

describe("parseSettings", () => {
  it("replaces a wrong type or an unknown option with the default", () => {
    expect(parseSettings({ uiScale: "huge", haptics: "yes", reduceMotion: 1, keepAwake: null, theme: "sepia" })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ uiScale: 2, haptics: 0, reduceMotion: "never", keepAwake: "no", theme: true })).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps a valid value for each new key", () => {
    expect(parseSettings({ uiScale: "small", haptics: false, reduceMotion: "always", keepAwake: false, theme: "light" })).toMatchObject({ uiScale: "small", haptics: false, reduceMotion: "always", keepAwake: false, theme: "light" });
  });

  it("keeps Mordor and still drops an unknown theme to the default", () => {
    expect(parseSettings({ theme: "mordor" }).theme).toBe("mordor");
    expect(parseSettings({ theme: "gondor" }).theme).toBe(DEFAULT_SETTINGS.theme);
  });
});

describe("parseSettings card pictures and moving fog", () => {
  it("defaults a missing or invalid cardQuality to high and a missing or invalid fogDrift to true", () => {
    expect(parseSettings({}).cardQuality).toBe("high");
    expect(parseSettings({ cardQuality: "ultra" }).cardQuality).toBe("high");
    expect(parseSettings({ cardQuality: 2 }).cardQuality).toBe("high");
    expect(parseSettings({}).fogDrift).toBe(true);
    expect(parseSettings({ fogDrift: "no" }).fogDrift).toBe(true);
  });

  it("round-trips low and false", () => {
    const stored = JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, cardQuality: "low", fogDrift: false }));
    expect(parseSettings(stored)).toMatchObject({ cardQuality: "low", fogDrift: false });
  });
});

describe("parseSettings casual deck size", () => {
  it("defaults to off, replaces a wrong type and round-trips on", () => {
    expect(DEFAULT_SETTINGS.casualDecks).toBe(false);
    expect(parseSettings({ casualDecks: 30 }).casualDecks).toBe(false);
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, casualDecks: true }))).casualDecks).toBe(true);
  });
});

describe("parseSettings explain timing words", () => {
  it("defaults to off, replaces a wrong type and round-trips on", () => {
    expect(DEFAULT_SETTINGS.timingTips).toBe(false);
    expect(parseSettings({}).timingTips).toBe(false);
    expect(parseSettings({ timingTips: "yes" }).timingTips).toBe(false);
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, timingTips: true }))).timingTips).toBe(true);
  });
});

describe("parseSettings table look", () => {
  it("defaults a missing, wrong-typed or unknown value to Cards, and keeps Avatars", () => {
    expect(parseSettings({}).tableLook).toBe("cards");
    expect(parseSettings({ tableLook: "portraits" }).tableLook).toBe("cards");
    expect(parseSettings({ tableLook: 1 }).tableLook).toBe("cards");
    expect(parseSettings({ tableLook: "avatars" }).tableLook).toBe("avatars");
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, tableLook: "avatars" }))).tableLook).toBe("avatars");
  });

  it("defaults Portrait size to Medium, and keeps a stored size", () => {
    expect(parseSettings({}).portraitSize).toBe("medium");
    expect(parseSettings({ portraitSize: "huge" }).portraitSize).toBe("medium");
    expect(parseSettings({ portraitSize: 2 }).portraitSize).toBe("medium");
    expect(parseSettings({ portraitSize: "large" }).portraitSize).toBe("large");
    expect(parseSettings({ tableLook: "avatars" }).portraitSize).toBe("medium");
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, portraitSize: "small" }))).portraitSize).toBe("small");
  });

  it("defaults Screen orientation to Auto, keeps a stored choice, and goes back to Auto on a reset", () => {
    expect(parseSettings({}).orientation).toBe("auto");
    expect(parseSettings({ orientation: "sideways" }).orientation).toBe("auto");
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, orientation: "landscape" }))).orientation).toBe("landscape");
    expect(restoreDefaults({ ...DEFAULT_SETTINGS, orientation: "landscape" }).orientation).toBe("auto");
  });

  it("defaults Show the full card to a press, and keeps a stored hover", () => {
    expect(parseSettings({}).fullCardWith).toBe("press");
    expect(parseSettings({ fullCardWith: "tap" }).fullCardWith).toBe("press");
    expect(parseSettings({ fullCardWith: "hover" }).fullCardWith).toBe("hover");
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, fullCardWith: "hover" }))).fullCardWith).toBe("hover");
  });
});

describe("parseSettings table as a list and confirm time", () => {
  it("defaults a missing, wrong-typed or unknown value", () => {
    expect(parseSettings({}).tableAsList).toBe("system");
    expect(parseSettings({ tableAsList: "sometimes" }).tableAsList).toBe("system");
    expect(parseSettings({ tableAsList: true }).tableAsList).toBe("system");
    expect(parseSettings({}).confirmTime).toBe("standard");
    expect(parseSettings({ confirmTime: "forever" }).confirmTime).toBe("standard");
    expect(parseSettings({ confirmTime: 10 }).confirmTime).toBe("standard");
  });

  it("round-trips every valid value", () => {
    expect(parseSettings({ tableAsList: "always" }).tableAsList).toBe("always");
    for (const confirmTime of ["standard", "long", "none"]) expect(parseSettings({ confirmTime }).confirmTime).toBe(confirmTime);
  });

  it("restores both to their defaults", () => {
    const changed = { ...DEFAULT_SETTINGS, tableAsList: "always" as const, confirmTime: "none" as const };
    expect(restoreDefaults(changed)).toMatchObject({ tableAsList: "system", confirmTime: "standard" });
  });
});

describe("parseSettings animation speed", () => {
  it("keeps every valid value, and drops the Banner closes value of an older save", () => {
    expect(parseSettings({ bannerCloses: "tap" })).not.toHaveProperty("bannerCloses");
    for (const animationSpeed of ["normal", "quick", "slow"]) expect(parseSettings({ animationSpeed }).animationSpeed).toBe(animationSpeed);
  });

  it("restores it to its default", () => {
    const changed = { ...DEFAULT_SETTINGS, animationSpeed: "slow" as const };
    expect(restoreDefaults(changed)).toMatchObject({ animationSpeed: "normal" });
  });
});

describe("restoreDefaults", () => {
  it("returns the defaults and keeps what the guide has explained", () => {
    const changed = { ...DEFAULT_SETTINGS, uiScale: "large" as const, theme: "light" as const, stopsOn: true, guide: false, guideSeen: { "3.3": 2 } };
    expect(restoreDefaults(changed)).toEqual({ ...DEFAULT_SETTINGS, guideSeen: { "3.3": 2 } });
  });
});

describe("parseSettings strong outlines and title face", () => {
  it("reads an older build's switch: on is On, off is Auto", () => {
    expect(parseSettings({ highContrast: true }).highContrast).toBe("always");
    expect(parseSettings({ highContrast: false }).highContrast).toBe("system");
    expect(parseSettings({}).highContrast).toBe("system");
  });

  it("keeps the three values and defaults an unknown or wrong-typed one", () => {
    for (const highContrast of ["system", "always", "off"]) expect(parseSettings({ highContrast }).highContrast).toBe(highContrast);
    expect(parseSettings({ highContrast: "sometimes" }).highContrast).toBe("system");
    expect(parseSettings({ highContrast: 1 }).highContrast).toBe("system");
  });

  it("parses the title face and restores it", () => {
    expect(parseSettings({}).titleFace).toBe("carved");
    expect(parseSettings({ titleFace: "plain" }).titleFace).toBe("plain");
    expect(parseSettings({ titleFace: "gothic" }).titleFace).toBe("carved");
    expect(restoreDefaults({ ...DEFAULT_SETTINGS, titleFace: "plain", highContrast: "off" })).toMatchObject({ titleFace: "carved", highContrast: "system" });
  });
});

describe("the feats settings", () => {
  it("start On with the progress line Off, keep their values through a write and a read, and drop a word they do not know", () => {
    expect(parseSettings(null)).toMatchObject({ feats: "on", featsProgress: false });
    expect(parseSettings({ feats: "quiet", featsProgress: true })).toMatchObject({ feats: "quiet", featsProgress: true });
    expect(parseSettings({ feats: "loud", featsProgress: "yes" })).toMatchObject({ feats: "on", featsProgress: false });
    const { user } = openUser();
    bindTableSettings(user, () => undefined, PHONE);
    tableSettings.getState().update({ feats: "off", featsProgress: true });
    expect(readTableSettings(user, PHONE)).toMatchObject({ feats: "off", featsProgress: true });
  });
});

describe("parseSettings sphere totals", () => {
  it("defaults to off, replaces a wrong type and round-trips on", () => {
    expect(DEFAULT_SETTINGS.sphereTally).toBe(false);
    expect(parseSettings({}).sphereTally).toBe(false);
    expect(parseSettings({ sphereTally: 1 }).sphereTally).toBe(false);
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, sphereTally: true }))).sphereTally).toBe(true);
  });
});

describe("parseSettings both players", () => {
  it("is off by default, reads only a flag and round-trips on", () => {
    expect(DEFAULT_SETTINGS.bothPlayers).toBe(false);
    expect(parseSettings({ bothPlayers: 1 }).bothPlayers).toBe(false);
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, bothPlayers: true }))).bothPlayers).toBe(true);
  });
});

describe("parseSettings starting resources", () => {
  it("is off by default and reads only a flag", () => {
    expect(DEFAULT_SETTINGS.startingResources).toBe(false);
    expect(parseSettings({ startingResources: 3 }).startingResources).toBe(false);
    expect(parseSettings(JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, startingResources: true }))).startingResources).toBe(true);
  });
});
