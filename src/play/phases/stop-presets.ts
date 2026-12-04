// The four standing answers to "how often should the table stop?" over the Stops settings (docs/design-system-table.md, Stops and Always use):
// each one is a value of `stopsOn` and `stops` (src/ui/table-settings.ts), so no field of its own is stored; a pair that matches none is Custom.
// Used by the web and the desktop's Stops panel and first-game question (play/chrome/web/stops-panel.tsx); the phone's carousel keeps its own switches.
import { STOP_POINTS, type TableSettings } from "../../ui/table-settings.ts";

export const STOP_PRESETS = ["every", "key", "combat", "planning"] as const;
export type StopPreset = (typeof STOP_PRESETS)[number];
export type PresetChoice = StopPreset | "custom";

// What each preset sets. "every" turns Stops off, so its list is the one the settings already hold.
const LISTS: Readonly<Record<Exclude<StopPreset, "every">, readonly string[]>> = {
  key: ["3.3", "shadow"],
  combat: ["6.2", "defense", "shadow", "damage", "strike"],
  planning: [],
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
