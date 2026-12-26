// The quick presets of Settings' first page (docs/design-system.md, Settings; user decision, 2026-11-21): each changes several settings at once. Pure, so a test reads it.
import type { TableSettings } from "../../ui/table-settings.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";
import type { SettingsPlatform } from "./settings-catalog.ts";

export type QuickSetup = { id: "read" | "calm" | "light"; title: string; line: string; change: Partial<TableSettings> };

/**
 * The quick presets: each changes several settings at once, and every setting stays its own after. A computer has no battery, so its
 * third preset eases a slow computer and leaves Keep screen on alone.
 */
export function quickSetups(platform: SettingsPlatform, w: Words = wordsNow()): readonly QuickSetup[] {
  const light: QuickSetup = platform.computer
    ? { id: "light", title: w.presetSmootherTitle, line: w.presetSmootherLine, change: { cardQuality: "low", fogDrift: false } }
    : { id: "light", title: w.presetBatteryTitle, line: w.presetBatteryLine, change: { cardQuality: "low", fogDrift: false, keepAwake: false } };
  return [
    { id: "read", title: w.presetReadTitle, line: w.presetReadLine, change: { uiScale: "large", titleFace: "plain", highContrast: "always" } },
    { id: "calm", title: w.presetCalmTitle, line: w.presetCalmLine, change: { reduceMotion: "always", spotlight: false, confirmTime: "long" } },
    light,
  ];
}

/** Whether every setting a quick preset changes already has its value. */
export function setupInUse(settings: TableSettings, setup: QuickSetup): boolean {
  return Object.entries(setup.change).every(([key, value]) => settings[key as keyof TableSettings] === value);
}
