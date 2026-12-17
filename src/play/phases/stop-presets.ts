// The four standing answers to "how often should the table pause?" over the Pauses settings (docs/design-system-table.md, Pauses and Always use):
// each one is a value of `stopsOn` and `stops` (src/ui/table-settings.ts), so no field of its own is stored; a pair that matches none is Custom.
// Used by the Pauses panel (play/chrome/pauses-panel.tsx), the top bar's Pauses button and the web's first-game question (play/chrome/web/stops-ask.tsx).
import { DEFAULT_STOPS, STOP_POINTS, toggleStop, type TableSettings } from "../../ui/table-settings.ts";

import { wordsNow, type Words, TABLES } from "../../ui/words/index.ts";

export const STOP_PRESETS = ["every", "key", "combat", "planning"] as const;
export type StopPreset = (typeof STOP_PRESETS)[number];
export type PresetChoice = StopPreset | "custom";

// What each preset sets. "every" turns Stops off, so its list is the one the settings already hold.
const LISTS: Readonly<Record<Exclude<StopPreset, "every">, readonly string[]>> = {
  key: DEFAULT_STOPS,
  combat: ["6.2", "defense", "shadow", "damage", "strike"],
  planning: [],
};

/** The one-line result each preset has in the words table given: the line under each answer of the first-game question. */
export const presetNotes = (w: Words): Readonly<Record<StopPreset, string>> => ({ every: w.presetNoteEvery, key: w.presetNoteKey, combat: w.presetNoteCombat, planning: w.presetNoteFewest });

/** The preset's name in the words table given. */
export const presetWords = (w: Words): Readonly<Record<StopPreset, string>> => ({ every: w.presetEvery, key: w.presetKey, combat: w.presetCombat, planning: w.presetFewest });

// The English of both, for what a screen reader hears of a preset (its word, then its one-line result), which the accessibility pass words.
export const PRESET_NOTES: Readonly<Record<StopPreset, string>> = presetNotes(TABLES.en);
export const PRESET_WORDS: Readonly<Record<StopPreset, string>> = presetWords(TABLES.en);

/** The stops a preset sets, in round order (the list `toggleStop` keeps). */
export function presetStops(preset: Exclude<StopPreset, "every">): readonly string[] {
  return STOP_POINTS.filter((point) => LISTS[preset].includes(point));
}

/** The settings a preset writes. */
export function presetChange(preset: StopPreset): Pick<TableSettings, "stopsOn"> & Partial<Pick<TableSettings, "stops">> {
  return preset === "every" ? { stopsOn: false } : { stopsOn: true, stops: presetStops(preset) };
}

/** The preset the settings match, or "custom". With Stops off every window asks, whatever list is held; a list that holds every window is Every step too. */
export function presetOf(settings: Pick<TableSettings, "stopsOn" | "stops">): PresetChoice {
  if (!settings.stopsOn) return "every";
  const held = STOP_POINTS.filter((point) => settings.stops.includes(point));
  if (held.length === STOP_POINTS.length) return "every";
  const same = (preset: Exclude<StopPreset, "every">) => held.length === LISTS[preset].length && held.every((point, at) => point === presetStops(preset)[at]);
  return (["key", "combat", "planning"] as const).find(same) ?? "custom";
}

/** The Pauses button's word: the preset's name, or "Custom". */
export function presetWord(choice: PresetChoice, w: Words = wordsNow()): string {
  return choice === "custom" ? w.presetCustom : presetWords(w)[choice];
}

/** Whether the table pauses at a window: every one while Pauses are off, else the ones the list holds. */
export function pausesAt(settings: Pick<TableSettings, "stopsOn" | "stops">, point: string): boolean {
  return !settings.stopsOn || settings.stops.includes(point);
}

/**
 * The settings a tap on one step of the Pauses panel writes. From Every step the tap takes that one step out. The list stays the player's own
 * (Stops on) even when it comes to hold every window, so each step the player turned on stays a pause (stops.ts); `presetOf` names that list Every step.
 */
export function stepChange(settings: Pick<TableSettings, "stopsOn" | "stops">, point: string): Pick<TableSettings, "stopsOn" | "stops"> {
  return { stopsOn: true, stops: settings.stopsOn ? toggleStop(settings.stops, point) : STOP_POINTS.filter((one) => one !== point) };
}
