import { describe, expect, it, vi } from "vitest";

import { alwaysCodes, alwaysRows, confirmTimeWords, contrastLine, fanMadeCredits, fogLine, qualityWords, reduceMotionWords, scaleWords, speedWords, strongOutlinesWords, tableListLine, tableListWords, themeLabels, themeWords } from "./settings-words.ts";
import { TABLES } from "../../ui/words/index.ts";
import { SPEEDS } from "../../ui/motion-tokens.ts";
import { CARD_QUALITY_OPTIONS, CONFIRM_TIME_OPTIONS, DEFAULT_SETTINGS, TABLE_LIST_OPTIONS, REDUCE_MOTION_OPTIONS, restoreDefaults, tableSettings, THEME_OPTIONS, UI_SCALE_OPTIONS } from "../../ui/table-settings.ts";
// The lines that name the phone's own setting follow the platform; the tests read the iOS one.
vi.mock("react-native", () => ({ Platform: { OS: "ios", select: (choices: { ios?: string; default?: string }) => choices.ios ?? choices.default } }));

const en = TABLES.en;
const italian = TABLES.it;
const effects = [
  { id: "sam.ready", cardCode: "01015" },
  { id: "pippin.draw", cardCode: "02001" },
];
const names = new Map([["01015", "Sam Gamgee"]]);

describe("the Responses list", () => {
  it("names each response by its card and falls back to the id", () => {
    expect(alwaysRows(["sam.ready", "pippin.draw", "gone.id"], effects, (code) => names.get(code))).toEqual([
      { effectId: "sam.ready", label: "Sam Gamgee" },
      { effectId: "pippin.draw", label: "pippin.draw" },
      { effectId: "gone.id", label: "gone.id" },
    ]);
  });

  it("puts the panel's prefix before each label", () => {
    expect(alwaysRows(["sam.ready"], effects, (code) => names.get(code), "Ask again: ")[0]?.label).toBe("Ask again: Sam Gamgee");
  });

  it("is empty when nothing is always used, and asks for each card once", () => {
    expect(alwaysRows([], effects, () => undefined)).toEqual([]);
    expect(alwaysCodes([], effects)).toEqual([]);
    expect(alwaysCodes(["sam.ready", "sam.ready", "unknown"], effects)).toEqual(["01015"]);
    expect(en.setLineAlwaysNone).toBe("None yet");
  });
});

describe("the words of each choice", () => {
  it("has a word for every option, in both languages", () => {
    for (const w of [en, italian]) {
      expect(Object.keys(themeWords(w))).toEqual([...THEME_OPTIONS]);
      expect(Object.keys(themeLabels(w))).toEqual([...THEME_OPTIONS]);
      expect(Object.keys(reduceMotionWords(w))).toEqual([...REDUCE_MOTION_OPTIONS]);
      expect(Object.keys(scaleWords(w))).toEqual([...UI_SCALE_OPTIONS]);
      expect(Object.keys(speedWords(w))).toEqual([...SPEEDS]);
      expect(Object.keys(tableListWords(w))).toEqual([...TABLE_LIST_OPTIONS]);
      expect(Object.keys(confirmTimeWords(w))).toEqual([...CONFIRM_TIME_OPTIONS]);
      expect(Object.keys(qualityWords(w))).toEqual([...CARD_QUALITY_OPTIONS]);
    }
    expect(speedWords(en).slow).toBe("Slow");
    expect(speedWords(italian).slow).toBe("Lenta");
    // One word for "follows the device" and one for "on" on every row that has them.
    expect([themeWords(en).system, reduceMotionWords(en).system, strongOutlinesWords(en).system, tableListWords(en).system]).toEqual(["Auto", "Auto", "Auto", "Auto"]);
    expect([reduceMotionWords(en).always, strongOutlinesWords(en).always, tableListWords(en).always]).toEqual(["On", "On", "On"]);
    expect([reduceMotionWords(italian).always, strongOutlinesWords(italian).always, tableListWords(italian).always]).toEqual(["Sì", "Sì", "Sì"]);
    expect(confirmTimeWords(en).once).toBe("One tap");
  });
});

describe("the hints and Reset all settings", () => {
  it("turning the hints on writes guideSeen {}, and a reset keeps guideSeen", () => {
    tableSettings.getState().hydrate({ ...DEFAULT_SETTINGS, guide: false, guideSeen: { "3.3": 2 } });
    // The Settings screen and the panel send this change when Beginner hints switches on.
    tableSettings.getState().update({ guide: true, guideSeen: {} });
    expect(tableSettings.getState().settings).toMatchObject({ guide: true, guideSeen: {} });
    const restored = restoreDefaults({ ...DEFAULT_SETTINGS, uiScale: "large", theme: "light", guideSeen: { "3.3": 2 } });
    expect(restored).toEqual({ ...DEFAULT_SETTINGS, guideSeen: { "3.3": 2 } });
    tableSettings.getState().hydrate(DEFAULT_SETTINGS);
  });
});

describe("the Moving background row's detail", () => {
  it("says why the background is already still, else what the switch moves: fog, the table's mist on Rivendell, embers on Mordor", () => {
    expect(fogLine(en, "dark", false)).toBe("Drifting fog in the background. Turn it off to save battery.");
    expect(fogLine(en, "light", false)).toBe("Drifting mist behind the table. Turn it off to save battery.");
    expect(fogLine(en, "mordor", false)).toBe("Embers rising in the background. Turn it off to save battery.");
    expect(fogLine(en, "light", false, true, true)).toBe("Nothing moves while a playmat is on the table.");
    for (const theme of ["dark", "mordor"] as const) expect(fogLine(en, theme, false, true, true)).toBe(fogLine(en, theme, false));
    for (const theme of ["dark", "light", "mordor"] as const) expect(fogLine(en, theme, true)).toBe("Reduce motion already stops the moving background.");
  });

  it("keeps the battery clause a phone says and drops it where a computer does", () => {
    expect(fogLine(en, "dark", false, false)).toBe("Drifting fog in the background.");
    expect(fogLine(italian, "dark", false, false)).toBe("Nebbia che scorre sullo sfondo.");
    expect(en.setLineAwake({ battery: false })).toBe("Keeps the screen on during a game.");
    expect(en.setLineMusic({ audio: false })).toBe("Music for the menus and each scenario.");
    expect(en.setLineMusic({ audio: true })).toContain("It pauses while another app plays audio.");
  });
});

describe("the long details", () => {
  it("name the phone's own setting and say what each choice does", () => {
    expect(contrastLine(en)).toContain("Auto follows Increase Contrast on your device");
    expect(tableListLine(en)).toContain("Auto turns it on with VoiceOver");
    expect(en.setLineTimingTips).toBe("Adds a label to words such as Response, Shadow and Forced on an enlarged card. Tap a label to read its rule.");
    expect(en.setLineSpeed).toContain("Quick also skips the phase titles");
    expect(en.setLineTitleFace).toBe("Carved is decorative. Plain is easier to read.");
  });

  it("name the fan-made publisher in the credit, in both languages", () => {
    expect(fanMadeCredits(en)).toContain("(ALeP)");
    expect(fanMadeCredits(italian)).toContain("Sostieni ALeP");
  });
});
