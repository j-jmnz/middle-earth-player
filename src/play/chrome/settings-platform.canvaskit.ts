// What Settings and the table panel draw on the web and the desktop (settings-platform.ts is the phone's; metro.config.js serves this file in
// its place on the web platform only): no Vibration (a browser or the desktop app never vibrates), Show the table as a list with its own words (the web
// draws the canvas, and the setting is the way to the list), Sound in an export packed with the sounds or the music (src/ui/sound/bundled.canvaskit.ts),
// Saves (backup and restore, src/screens/settings/web), and Storage in the web app's build only, where the files are downloaded (src/screens/settings/web/storage-page.tsx): the desktop app
// carries its files in the install.
import type { SettingsPlatform } from "./settings-catalog.ts";
import { MUSIC_BUNDLED } from "../../ui/sound/music.ts";
import { SOUNDS_BUNDLED } from "../../ui/sound/sound.ts";
import { fingerIsMain } from "../../ui/web/main-pointer.ts";
import { keyPrefs } from "../../ui/web/key-prefs.ts";
import { useStore } from "zustand";

// A computer, unless this is the web app on a phone or a tablet, whose main pointer is a finger and whose battery matters (ui/web/main-pointer.ts): there Settings says Save battery and the full Keep
// screen on line, and shows no Keyboard section. The desktop and the browser dev build are computers.
export const SETTINGS_PLATFORM: SettingsPlatform = { haptics: false, notices: typeof Notification !== "undefined", tableList: true, saves: true, storage: process.env.EXPO_PUBLIC_WEBAPP === "1", computer: !fingerIsMain(), sounds: SOUNDS_BUNDLED, music: MUSIC_BUNDLED, mouse: !fingerIsMain() };

// Show the table as a list, worded for a browser and the desktop app (the phone's line names TalkBack, VoiceOver and Switch Access): a screen reader a browser cannot detect and keyboard play.
export const TABLE_LIST_DETAIL =
  "Shows cards and choices as a text list instead of the drawn table. Auto turns it on only in the desktop app, when it reports a screen reader. In a browser, pick On to use a screen reader or to play by keyboard.";

/** Whether Keyboard shortcuts are on, which is what turns the Alt look on (table-shortcuts.ts). */
export function useShortcutsOn(): boolean {
  return useStore(keyPrefs, (state) => state.prefs.shortcuts);
}

/**
 * A detail line as the web says it: a page cannot hear another app's audio, so the music does not pause for it (src/ui/sound/other-audio.ts), and a computer has no battery to spare, so
 * its battery clauses are dropped (a phone or a tablet keeps them).
 */
export function platformLine(line: string): string {
  const said = line.replace(" It pauses while another app plays audio.", "");
  return SETTINGS_PLATFORM.computer ? said.replace(/ (Turn it off to save|Uses more) battery\./, "") : said;
}
