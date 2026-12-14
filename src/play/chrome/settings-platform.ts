// What the phone's Settings and table panel draw (settings-catalog.ts, SettingsPlatform): Vibration, Show the table as a list but in a web build with no
// canvas, which is already a list, Sound in a bundle packed with the sounds or the music, and Saves (backup and restore,
// src/screens/settings/phone-saves.native.tsx). No Storage: the phone app carries its files in the install. settings-platform.canvaskit.ts is the web's and the desktop's, which metro.config.js serves in its place on the web platform only.
import { Platform } from "react-native";

import type { SettingsPlatform } from "./settings-catalog.ts";
import { TABLE_LIST_LINE } from "./settings-words.ts";
import { MUSIC_BUNDLED } from "../../ui/sound/music.ts";
import { SOUNDS_BUNDLED } from "../../ui/sound/sound.ts";

// Waits for the Italian card pictures, which are opt-in only: the phone shows Storage once a language's pictures can be downloaded there.
// const STORAGE = true;
const STORAGE = false;

export const SETTINGS_PLATFORM: SettingsPlatform = { haptics: true, tableList: Platform.OS !== "web", saves: true, storage: STORAGE, computer: false, sounds: SOUNDS_BUNDLED, music: MUSIC_BUNDLED };

// Show the table as a list's detail, which names the phone's screen reader.
export const TABLE_LIST_DETAIL = TABLE_LIST_LINE;

/** Whether single-key shortcuts are on: the phone has none (the web and the desktop read their own store, settings-platform.canvaskit.ts). */
export function useShortcutsOn(): boolean {
  return false;
}

/** A detail line as this platform says it: the phone keeps its battery clauses. */
export function platformLine(line: string): string {
  return line;
}
