// What Settings and the table panel draw on the web and the desktop (settings-platform.ts is the phone's; metro.config.js serves this file in
// its place on the web platform only): no Vibration (only a gamepad vibrates, whose switch is in the Controller section, screens/settings/page.canvaskit.tsx), Show the table as a list with its own words (the web
// draws the canvas, and the setting is the way to the list), Sound in an export packed with the sounds or the music (src/ui/sound/bundled.canvaskit.ts),
// Saves (backup and restore, src/screens/settings/web), and Storage in the web app's build only, where the files are downloaded (src/screens/settings/web/storage-page.tsx): the desktop app
// carries its files in the install.
import type { SettingsPlatform } from "./settings-catalog.ts";
import { MUSIC_BUNDLED } from "../../ui/sound/music.ts";
import { SOUNDS_BUNDLED } from "../../ui/sound/sound.ts";
import type { Words } from "../../ui/words/index.ts";
import { isHalvesScreen } from "../../ui/size-class.ts";
import { fingerIsMain } from "../../ui/web/main-pointer.ts";
import { keyPrefs } from "../../ui/web/key-prefs.ts";
import { useStore } from "zustand";

// Show both players, where the screen can hold a window with two halves, whatever the window's size now. A place with no screen to read (a test) has it.
const HALVES = typeof screen === "undefined" || isHalvesScreen(screen.width, screen.height);

// A computer, unless this is the web app on a phone or a tablet, whose main pointer is a finger and whose battery matters (ui/web/main-pointer.ts): there Settings says Save battery and the full Keep
// screen on line, and shows no Keyboard section. The desktop and the browser dev build are computers.
export const SETTINGS_PLATFORM: SettingsPlatform = { haptics: false, notices: typeof Notification !== "undefined", tableList: true, saves: true, storage: process.env.EXPO_PUBLIC_WEBAPP === "1", computer: !fingerIsMain(), sounds: SOUNDS_BUNDLED, music: MUSIC_BUNDLED, mouse: !fingerIsMain(), bothPlayers: HALVES };

// Show the table as a list, worded for a browser and the desktop app (the phone's line names TalkBack, VoiceOver and Switch Access): a screen reader a browser cannot detect and keyboard play.
export const tableListDetail = (w: Words): string => w.setLineTableListWeb;

/** Whether Keyboard shortcuts are on, which is what turns the Alt look on (table-shortcuts.ts). */
export function useShortcutsOn(): boolean {
  return useStore(keyPrefs, (state) => state.prefs.shortcuts);
}

/**
 * The clauses a detail line keeps on the web: a page cannot hear another app's audio, so the music does not pause for it (src/ui/sound/other-audio.ts), and a computer has no battery to spare, so
 * its battery clauses are dropped (a phone or a tablet keeps them).
 */
export const PLATFORM_CLAUSES: { audio: boolean; battery: boolean } = { audio: false, battery: !SETTINGS_PLATFORM.computer };
