// The four standing answers to "how often should the table stop?" over the Stops settings (docs/design-system-table.md, Stops and Always use):
// each one is a value of `stopsOn` and `stops` (src/ui/table-settings.ts), so no field of its own is stored; a pair that matches none is Custom.
// Used by the web and the desktop's Stops panel and first-game question (play/chrome/web/stops-panel.tsx); the phone's carousel keeps its own switches.
import { DEFAULT_STOPS, STOP_POINTS, type TableSettings } from "../../ui/table-settings.ts";

export const STOP_PRESETS = ["every", "key", "combat", "planning"] as const;
export type StopPreset = (typeof STOP_PRESETS)[number];
export type PresetChoice = StopPreset | "custom";

// What each preset sets. "every" turns Stops off, so its list is the one the settings already hold.
const LISTS: Readonly<Record<Exclude<StopPreset, "every">, readonly string[]>> = {
  key: DEFAULT_STOPS,
  combat: ["6.2", "defense", "shadow", "damage", "strike"],
  planning: [],
};

// The one-line result each preset has, read under its word in the Stops panel and the first-game question.
export const PRESET_NOTES: Readonly<Record<StopPreset, string>> = {
  every: "The table stops wherever a card can be played.",
  key: "The table stops only at the steps most decks use. You can change them.",
  combat: "The table stops only at the windows of the enemies' attacks and your own.",
  planning: "The table stops only for planning, the quest commit, Responses and choices.",
};

export const PRESET_WORDS: Readonly<Record<StopPreset, string>> = { every: "Every window", key: "Key moments", combat: "Combat only", planning: "Planning and choices only" };

/** The stops a preset sets, in round order (the list `toggleStop` keeps). */
export function presetStops(preset: Exclude<StopPreset, "every">): readonly string[] {
  return STOP_POINTS.filter((point) => LISTS[preset].includes(point));
}

/** The settings a preset writes. */
export function presetChange(preset: StopPreset): Pick<TableSettings, "stopsOn"> & Partial<Pick<TableSettings, "stops">> {
  return preset === "every" ? { stopsOn: false } : { stopsOn: true, stops: presetStops(preset) };
}

/** The preset the settings match, or "custom". With Stops off every window asks, whatever list is held. */
export function presetOf(settings: Pick<TableSettings, "stopsOn" | "stops">): PresetChoice {
  if (!settings.stopsOn) return "every";
  const held = STOP_POINTS.filter((point) => settings.stops.includes(point));
  const same = (preset: Exclude<StopPreset, "every">) => held.length === LISTS[preset].length && held.every((point, at) => point === presetStops(preset)[at]);
  return (["key", "combat", "planning"] as const).find(same) ?? "custom";
}

/** The Stops button's word: the preset's name, or "Custom". */
export function presetWord(choice: PresetChoice): string {
  return choice === "custom" ? "Custom" : PRESET_WORDS[choice];
}
