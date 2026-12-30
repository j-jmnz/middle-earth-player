import { describe, expect, it, vi } from "vitest";

import { CATEGORIES, categoriesFor, categorySummary, drawnFor, homeOf, PANEL_BARE_ROWS, PANEL_GROUPS, PANEL_ROWS, panelGroupsFor, rowsFor, searchSettings, settingTitles, type SettingId, type SettingsPlatform } from "./settings-catalog.ts";
import { quickSetups, setupInUse } from "./settings-presets.ts";
import { DEFAULT_SETTINGS, restoreDefaults, tableSettings } from "../../ui/table-settings.ts";
import { TABLES } from "../../ui/words/index.ts";
// The lines that name the phone's own setting follow the platform; the tests read the iOS one.
vi.mock("react-native", () => ({ Platform: { OS: "ios", select: (choices: { ios?: string; default?: string }) => choices.ios ?? choices.default } }));

const PHONE: SettingsPlatform = { haptics: true, tableList: true, saves: true, storage: false, computer: false, sounds: true, music: true };
const COMPUTER: SettingsPlatform = { haptics: false, tableList: true, saves: true, storage: false, computer: true, sounds: false, music: false };
const ids = (query: string, platform = PHONE) => searchSettings(query, platform).map((hit) => `${hit.kind}:${hit.id}`);

describe("the Language setting", () => {
  it("is found by each word a player may type, and lives in its own Language category after Appearance", () => {
    for (const query of ["language", "lingua", "italiano", "english"]) expect(ids(query), query).toContain("setting:language");
    expect(homeOf("language")).toBe("language");
    expect(categoriesFor(PHONE).map((each) => each.id).slice(0, 2)).toEqual(["look", "language"]);
    // The category is found by the words of its downloads too.
    for (const query of ["translation", "spanish", "deutsch"]) expect(ids(query), query).toContain("category:language");
  });

  it("is named in the Language summary, and no longer in Appearance's", () => {
    expect(categorySummary("language", DEFAULT_SETTINGS, PHONE)).toBe("Menus: English");
    expect(categorySummary("language", { ...DEFAULT_SETTINGS, language: "it" }, PHONE)).toBe("Menus: Italiano");
    expect(categorySummary("look", { ...DEFAULT_SETTINGS, language: "it" }, PHONE)).not.toContain("Italiano");
  });
});

describe("the decision cue's rows (Settings, Online play)", () => {
  const rows = CATEGORIES.find((each) => each.id === "online")?.rows ?? [];
  const cue: SettingId[] = ["decisionSound", "decisionHaptic", "decisionNotify"];

  it("are the last rows of Online play, and the cue is on at first except the notification", () => {
    expect(rows.slice(-3)).toEqual(cue);
    expect(DEFAULT_SETTINGS).toMatchObject({ decisionSound: true, decisionHaptic: true, decisionNotify: false });
  });

  it("draws the haptic row where a phone vibrates and the notification row only where the platform has notifications", () => {
    expect(rowsFor(cue, PHONE)).toEqual(["decisionSound", "decisionHaptic"]);
    expect(rowsFor(cue, COMPUTER)).toEqual([]);
    expect(rowsFor(cue, { ...COMPUTER, notices: true })).toEqual(["decisionNotify"]);
    expect(rowsFor(cue, { ...PHONE, notices: true })).toEqual(cue);
  });

  it("are found by the words a player would type", () => {
    const online: SettingsPlatform = { ...PHONE, onlinePlay: true, notices: true };
    expect(ids("notification", online)).toContain("setting:decisionNotify");
    expect(ids("my decision", online)).toEqual(expect.arrayContaining(["setting:decisionSound", "setting:decisionHaptic"]));
  });
});

describe("the categories", () => {
  it("hold every setting, each with one home outside Accessibility but Show the table as a list", () => {
    const all = Object.keys(settingTitles()) as SettingId[];
    const homes = CATEGORIES.filter((each) => each.id !== "accessibility").flatMap((each) => each.rows);
    expect(new Set(homes).size).toBe(homes.length);
    expect([...homes, "tableList"].sort()).toEqual([...all].sort());
    expect(homeOf("scale")).toBe("look");
    expect(homeOf("confirmTime")).toBe("playing");
    expect(homeOf("tableList")).toBe("accessibility");
  });

  it("keep Performance to the two settings that ease the device, and Keep screen on in Gameplay", () => {
    expect(CATEGORIES.find((each) => each.id === "performance")?.rows).toEqual(["quality", "fog"]);
    expect(homeOf("awake")).toBe("playing");
    expect(homeOf("casualDecks")).toBe("playing");
  });

  it("put the two feats settings last in Gameplay, and find them by feat, achievement and badge", () => {
    const playing = CATEGORIES.find((each) => each.id === "playing")?.rows ?? [];
    expect(playing.slice(-2)).toEqual(["feats", "featsProgress"]);
    expect(DEFAULT_SETTINGS.feats).toBe("on");
    expect(DEFAULT_SETTINGS.featsProgress).toBe(false);
    for (const word of ["feats", "achievement", "badge"]) expect(ids(word)).toContain("setting:feats");
    expect(ids("badge")).toContain("setting:featsProgress");
  });

  it("show Storage after Saves, only where the app downloads its files", () => {
    expect(categoriesFor(PHONE).map((each) => each.id)).not.toContain("storage");
    expect(categoriesFor(COMPUTER).map((each) => each.id)).not.toContain("storage");
    const ids = categoriesFor({ ...COMPUTER, storage: true }).map((each) => each.id);
    expect(ids.slice(ids.indexOf("saves"), ids.indexOf("saves") + 3)).toEqual(["saves", "storage", "updates"]);
    expect(searchSettings("pictures download", { ...COMPUTER, storage: true })).toContainEqual({ kind: "category", id: "storage" });
    expect(searchSettings("booklets", PHONE)).toEqual([]);
  });

  it("show Saves where the app backs up its saves, which every client does, and Vibration only on a phone", () => {
    expect(categoriesFor(PHONE).map((each) => each.id)).toContain("saves");
    expect(categoriesFor(COMPUTER).map((each) => each.id)).toContain("saves");
    expect(categoriesFor({ ...PHONE, saves: false }).map((each) => each.id)).not.toContain("saves");
    expect(rowsFor(PANEL_ROWS, COMPUTER)).not.toContain("haptics");
    expect(rowsFor(PANEL_ROWS, PHONE)).toContain("haptics");
  });

  it("show Sound only in a bundle packed with the sounds or the music, and only the rows it has files for", () => {
    expect(categoriesFor(COMPUTER).map((each) => each.id)).not.toContain("sound");
    expect(categoriesFor({ ...COMPUTER, music: true }).map((each) => each.id)).toContain("sound");
    expect(rowsFor(["sounds", "soundVolume", "music", "musicVolume"], { ...PHONE, sounds: false })).toEqual(["music", "musicVolume"]);
    expect(ids("soundtrack", COMPUTER)).toEqual([]);
  });

  it("show Pause other apps' audio on a phone that plays something, and never on a computer", () => {
    const rows = ["music", "stopOtherAudio"] as const;
    expect(rowsFor(rows, PHONE)).toEqual(["music", "stopOtherAudio"]);
    expect(rowsFor(rows, { ...PHONE, sounds: false, music: false })).toEqual([]);
    expect(rowsFor(rows, { ...COMPUTER, sounds: true, music: true })).toEqual(["music"]);
  });

  it("say what each is set to now", () => {
    expect(categorySummary("sound", DEFAULT_SETTINGS, PHONE)).toBe("Effects 80% · Music 50%");
    expect(categorySummary("sound", { ...DEFAULT_SETTINGS, music: false }, { ...PHONE, sounds: false })).toBe("Music off");
    expect(categorySummary("look", DEFAULT_SETTINGS, PHONE)).toBe("Ringwraith · Medium text · Carved titles · Full cards");
    expect(categorySummary("motion", DEFAULT_SETTINGS, PHONE)).toBe("Normal speed · Replays on · Vibration on");
    expect(categorySummary("motion", DEFAULT_SETTINGS, COMPUTER)).toBe("Normal speed · Replays on");
    expect(categorySummary("motion", { ...DEFAULT_SETTINGS, animationSpeed: "quick", revealSpeed: "slow", revealWait: "tap" }, COMPUTER)).toBe("Quick speed · Slow reveals · Reveals wait · Replays on");
    expect(categorySummary("performance", { ...DEFAULT_SETTINGS, fogDrift: false }, PHONE)).toBe("High quality · Background off");
    expect(categorySummary("playing", DEFAULT_SETTINGS, PHONE)).toBe("Hints on · Pauses off · Keyword help off");
  });
});

describe("the table's panel", () => {
  it("keeps the settings a player changes during a game, in five groups, Display first", () => {
    expect(panelGroupsFor(PHONE, true).map((group) => [group.title, ...group.rows])).toEqual([
      ["Display", "tableLook", "portraitSize", "scale", "sphereTally"],
      ["Pace", "speed", "revealSpeed", "revealWait", "spotlight", "confirmTime"],
      ["Help", "guide", "timingTips", "always"],
      ["Sound and feedback", "sounds", "soundVolume", "music", "musicVolume", "musicSource", "scenarioMusic", "haptics"],
      ["Performance", "quality", "fog"],
    ]);
    expect(PANEL_ROWS).toEqual(PANEL_GROUPS.flatMap((group) => group.rows));
    expect(PANEL_ROWS).not.toContain("stops");
  });

  it("draws Automatic Responses only while its list has an entry", () => {
    const help = (hasAlways: boolean) => panelGroupsFor(PHONE, hasAlways).find((group) => group.id === "help")?.rows;
    expect(help(false)).toEqual(["guide", "timingTips"]);
    expect(help(true)).toEqual(["guide", "timingTips", "always"]);
  });

  it("shows no heading for a group none of whose rows the platform draws", () => {
    // A computer with neither the sounds nor the music packed, which never vibrates: Sound and feedback has no row.
    expect(panelGroupsFor(COMPUTER, false).map((group) => group.id)).toEqual(["display", "pace", "help", "performance"]);
    expect(panelGroupsFor(PHONE, false).map((group) => group.id)).toEqual(["display", "pace", "help", "sound", "performance"]);
    // At an online table the Online table group comes first.
    expect(panelGroupsFor(PHONE, false, true).map((group) => group.id)).toEqual(["online", "display", "pace", "help", "sound", "performance"]);
    expect(panelGroupsFor(PHONE, true, false, undefined, () => [])).toEqual([]);
  });

  it("heads the sound group by what the platform draws under it", () => {
    const title = (platform: SettingsPlatform) => panelGroupsFor(platform, false).find((group) => group.id === "sound")?.title;
    // A phone vibrates: the group holds the sounds and the feedback.
    expect(title(PHONE)).toBe("Sound and feedback");
    // No Vibration row on the web and the desktop: the heading says Sound.
    expect(title({ ...COMPUTER, sounds: true, music: true })).toBe("Sound");
    // A phone packed with neither the sounds nor the music has the vibration alone.
    expect(title({ ...PHONE, sounds: false, music: false })).toBe("Feedback");
  });

  it("draws Show the full card where there is a mouse, and Cards in play everywhere", () => {
    const display = (platform: SettingsPlatform) => panelGroupsFor(platform, false).find((group) => group.id === "display")?.rows;
    expect(display(PHONE)).toEqual(["tableLook", "portraitSize", "scale", "sphereTally"]);
    expect(display({ ...COMPUTER, mouse: true })).toEqual(["tableLook", "portraitSize", "scale", "sphereTally", "fullCard"]);
    expect(homeOf("tableLook")).toBe("look");
    expect(homeOf("fullCard")).toBe("look");
    expect(rowsFor(["tableLook", "fullCard"], PHONE)).toEqual(["tableLook"]);
    expect(rowsFor(["tableLook", "fullCard"], { ...COMPUTER, mouse: true })).toEqual(["tableLook", "fullCard"]);
    expect(ids("avatars")).toContain("setting:tableLook");
    expect(ids("hover")).not.toContain("setting:fullCard");
  });

  it("draws Show both players on a screen that holds two halves only, in Appearance and in the table's Display group", () => {
    const large: SettingsPlatform = { ...PHONE, bothPlayers: true };
    expect(homeOf("bothPlayers")).toBe("look");
    expect(rowsFor(["sphereTally", "bothPlayers"], PHONE)).toEqual(["sphereTally"]);
    expect(rowsFor(["sphereTally", "bothPlayers"], large)).toEqual(["sphereTally", "bothPlayers"]);
    expect(panelGroupsFor(large, false).find((group) => group.id === "display")?.rows).toEqual(["tableLook", "portraitSize", "scale", "sphereTally", "bothPlayers"]);
    expect(ids("two-handed", large)).toContain("setting:bothPlayers");
    expect(ids("two-handed")).not.toContain("setting:bothPlayers");
  });

  it("draws Screen orientation on the phone's Appearance page only, and finds it by the words a player uses", () => {
    const app: SettingsPlatform = { ...PHONE, turns: true };
    expect(homeOf("orientation")).toBe("look");
    expect(rowsFor(["scale", "orientation"], app)).toEqual(["scale", "orientation"]);
    expect(rowsFor(["scale", "orientation"], COMPUTER)).toEqual(["scale"]);
    for (const query of ["landscape", "rotate", "sideways"]) {
      expect(ids(query, app), query).toEqual(["setting:orientation"]);
      expect(ids(query, COMPUTER), query).toEqual([]);
    }
    // The table is in landscape whatever it says, so the table's panel leaves it out.
    expect(PANEL_ROWS).not.toContain("orientation");
  });

  it("draws Portrait size after Cards in play, only while Cards in play is Portraits", () => {
    const look = CATEGORIES.find((category) => category.id === "look");
    expect(look?.rows.slice(look.rows.indexOf("tableLook"), look.rows.indexOf("tableLook") + 2)).toEqual(["tableLook", "portraitSize"]);
    expect(homeOf("portraitSize")).toBe("look");
    expect(settingTitles().portraitSize).toBe("Portrait size");
    expect(PANEL_ROWS).toContain("portraitSize");
    expect(drawnFor("portraitSize", DEFAULT_SETTINGS)).toBe(false);
    expect(drawnFor("portraitSize", { ...DEFAULT_SETTINGS, tableLook: "avatars" })).toBe(true);
    expect(drawnFor("tableLook", DEFAULT_SETTINGS)).toBe(true);
    expect(ids("portrait")).toContain("setting:portraitSize");
  });

  it("draws My playlist and its order while Music source is My playlist, and Shuffle menu music while it is Scenario music", () => {
    const drawn = (settings: typeof DEFAULT_SETTINGS) => (CATEGORIES.find((each) => each.id === "sound")?.rows ?? []).filter((id) => drawnFor(id, settings)).slice(4);
    expect(drawn(DEFAULT_SETTINGS)).toEqual(["musicSource", "menuShuffle", "scenarioMusic", "stopOtherAudio"]);
    expect(drawn({ ...DEFAULT_SETTINGS, musicSource: "playlist" })).toEqual(["musicSource", "playlist", "playlistOrder", "scenarioMusic", "stopOtherAudio"]);
  });

  it("draws no line under the rows whose name says what they do, and keeps it where the name does not", () => {
    expect(PANEL_BARE_ROWS).toEqual(["speed", "revealSpeed", "spotlight", "music", "musicSource", "guide", "quality", "tableLook", "portraitSize"]);
    expect(PANEL_BARE_ROWS.every((id) => PANEL_ROWS.includes(id))).toBe(true);
    for (const id of ["confirmTime", "timingTips", "fog", "always"] as const) expect(PANEL_BARE_ROWS).not.toContain(id);
  });
});

describe("the search", () => {
  it("finds nothing for an empty query", () => {
    expect(searchSettings("  ", PHONE)).toEqual([]);
  });

  it("finds a setting by the words a player uses, once, with its home", () => {
    expect(ids("vibrate")).toEqual(["setting:haptics"]);
    expect(ids("vibrate", COMPUTER)).toEqual([]);
    expect(ids("soundtrack")).toEqual(["setting:music", "setting:musicVolume", "setting:musicSource", "setting:playlist", "setting:menuShuffle", "setting:scenarioMusic"]);
    expect(ids("randomize")).toEqual(["setting:menuShuffle"]);
    expect(ids("playlist")).toEqual(expect.arrayContaining(["setting:musicSource", "setting:playlist", "setting:playlistOrder"]));
    expect(ids("soundtrack", { ...PHONE, music: false })).toEqual([]);
    expect(ids("dark")).toContain("setting:theme");
    expect(searchSettings("contrast", PHONE).filter((hit) => hit.id === "contrast")).toEqual([{ kind: "setting", id: "contrast", home: "look" }]);
  });

  it("puts a setting whose name holds the query first, then the categories", () => {
    expect(ids("motion")[0]).toBe("setting:reduceMotion");
    expect(ids("motion").at(-1)).toBe("category:motion");
    expect(ids("backup")).toEqual(["category:saves"]);
    expect(ids("backup", COMPUTER)).toEqual(["category:saves"]);
    expect(ids("privacy")).toEqual(["category:about"]);
  });

  it("finds a renamed setting or category by its old name", () => {
    const old: Readonly<Record<string, string>> = {
      haptics: "setting:haptics",
      "ui scale": "setting:scale",
      "combat spotlight": "setting:spotlight",
      "stops on": "setting:stops",
      "confirm time": "setting:confirmTime",
      "first-game guide": "setting:guide",
      "explain timing words": "setting:timingTips",
      "debug tools": "setting:debugTools",
      "check for new versions": "setting:checkUpdates",
      "title face": "setting:titleFace",
      "title style": "setting:titleFace",
      "title font": "setting:titleFace",
      "card pictures": "setting:quality",
      "effects volume": "setting:soundVolume",
      "stop other audio": "setting:stopOtherAudio",
      "keep screen awake": "setting:awake",
      "responses used every time": "setting:always",
      "table as a list": "setting:tableList",
      "restore defaults": "category:about",
      look: "category:look",
      motion: "category:motion",
      playing: "category:playing",
    };
    for (const [query, hit] of Object.entries(old)) expect(ids(query), query).toContain(hit);
  });

  it("needs every word of the query", () => {
    expect(ids("screen awake")).toEqual(["setting:awake"]);
  });
});

describe("the quick presets", () => {
  it("are in use only while every setting has its value, and Reset all settings ends them", () => {
    const [read] = quickSetups(PHONE);
    if (!read) throw new Error("no preset");
    expect(setupInUse(DEFAULT_SETTINGS, read)).toBe(false);
    const used = { ...DEFAULT_SETTINGS, ...read.change };
    expect(setupInUse(used, read)).toBe(true);
    expect(setupInUse({ ...used, titleFace: "carved" }, read)).toBe(false);
    expect(setupInUse(restoreDefaults(used), read)).toBe(false);
  });

  it("ease a computer without touching Keep screen on", () => {
    expect(quickSetups(PHONE).map((each) => each.title)).toEqual(["Easier to read", "Calm table", "Save battery"]);
    const light = quickSetups(COMPUTER)[2];
    expect(light?.title).toBe("Run smoother");
    expect(light?.change).not.toHaveProperty("keepAwake");
  });
});

describe("the search in Italian", () => {
  const italian = TABLES.it;
  const idsIt = (query: string, platform = PHONE) => searchSettings(query, platform, italian).map((hit) => `${hit.kind}:${hit.id}`);

  it("finds a setting by its Italian title, first, and still by the English keywords and names", () => {
    expect(idsIt("tema")[0]).toBe("setting:theme");
    expect(idsIt("velocità animazioni")).toContain("setting:speed");
    expect(idsIt("vibrazione")).toEqual(["setting:haptics"]);
    // The English words a guide uses still find it.
    expect(idsIt("vibrate")).toEqual(["setting:haptics"]);
    expect(idsIt("theme")).toContain("setting:theme");
    expect(idsIt("dark")).toContain("setting:theme");
    expect(idsIt("backup")).toEqual(["category:saves"]);
    expect(idsIt("salvataggi")).toContain("category:saves");
  });

  it("names the categories, the presets and the summaries in Italian", () => {
    expect(categoriesFor(PHONE, italian).map((each) => each.title)).toEqual(["Aspetto", "Lingua", "Animazioni e feedback", "Audio", "Gioco", "Accessibilità", "Prestazioni", "Salvataggi", "Aggiornamenti", "Informazioni"]);
    expect(quickSetups(PHONE, italian).map((each) => each.title)).toEqual(["Più facile da leggere", "Tavolo tranquillo", "Risparmia batteria"]);
    expect(categorySummary("look", { ...DEFAULT_SETTINGS, language: "it" }, PHONE, italian)).toBe("Ringwraith · Testo medio · Titoli intagliati · Carte intere");
    expect(categorySummary("playing", DEFAULT_SETTINGS, PHONE, italian)).toBe("Suggerimenti: sì · Pause: no · Aiuto parole chiave: no");
    expect(panelGroupsFor(PHONE, false, false, italian).map((group) => group.title)).toEqual(["Schermo", "Ritmo", "Aiuto", "Audio e feedback", "Prestazioni"]);
  });

  it("follows the Language setting when no table is passed", () => {
    tableSettings.getState().update({ language: "it" });
    try {
      expect(settingTitles().theme).toBe("Tema");
      expect(searchSettings("tema", PHONE)[0]).toEqual({ kind: "setting", id: "theme", home: "look" });
    } finally {
      tableSettings.getState().hydrate(DEFAULT_SETTINGS);
    }
    expect(settingTitles().theme).toBe("Theme");
  });
});
