// What the phone's Settings and table panel draw (settings-catalog.ts, SettingsPlatform): Vibration, Show the table as a list but in a web build with no
// canvas, which is already a list, Sound in a bundle packed with the sounds or the music, and Saves (backup and restore,
// src/screens/settings/phone-saves.native.tsx). No Storage: the phone app carries its files in the install. settings-platform.canvaskit.ts is the web's and the desktop's, which metro.config.js serves in its place on the web platform only.
import { Dimensions, Platform } from "react-native";

import type { SettingsPlatform } from "./settings-catalog.ts";
import { tableListLine } from "./settings-words.ts";
import { MUSIC_BUNDLED } from "../../ui/sound/music.ts";
import { canHoldOrientation } from "../../ui/orientation/screen-orientation.ts";
import { isHalvesScreen, isTabletScreen } from "../../ui/size-class.ts";
import { SOUNDS_BUNDLED } from "../../ui/sound/sound.ts";
import type { Words } from "../../ui/words/index.ts";

// Off here: src/play may not import the picture lists, so the Settings screens add Storage in the phone and the desktop app once a download is offered, the Italian card pictures included (src/screens/settings/platform.ts, SCREEN_PLATFORM).
const STORAGE = false;

// Screen orientation, where the system lets the app choose, and Show both players, where the screen has the room. Read once: a foldable keeps the answer of the screen it started on.
const screen = Dimensions.get("screen");
const TURNS = canHoldOrientation(Platform.OS, Number(Platform.Version), isTabletScreen(screen.width, screen.height));

export const SETTINGS_PLATFORM: SettingsPlatform = { haptics: true, tableList: Platform.OS !== "web", saves: true, storage: STORAGE, computer: false, sounds: SOUNDS_BUNDLED, music: MUSIC_BUNDLED, turns: TURNS, bothPlayers: isHalvesScreen(screen.width, screen.height) };

// Show the table as a list's detail, which names the phone's screen reader.
export const tableListDetail = (w: Words): string => tableListLine(w);

/**
 * The clauses a detail line keeps on this platform: the phone says that music pauses for another app's audio and what costs battery (the rows ask: setting-row.tsx).
 */
export const PLATFORM_CLAUSES: { audio: boolean; battery: boolean } = { audio: true, battery: true };

/** Whether single-key shortcuts are on: the phone has none (the web and the desktop read their own store, settings-platform.canvaskit.ts). */
export function useShortcutsOn(): boolean {
  return false;
}
