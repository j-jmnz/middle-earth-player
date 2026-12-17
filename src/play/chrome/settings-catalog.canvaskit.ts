// The settings catalog on the web and the desktop: the phone's settings-catalog.ts (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name), except that a search never finds Check for updates in the web app, which draws no such row, nor Keep screen on in a browser without the Screen Wake Lock, which the pages and the table's panel do not draw either (rowsFor; setting-row.canvaskit.tsx for About's own row), and that a
// search for full screen finds Appearance in the desktop app, whose page has that row near its foot (src/screens/settings/web/full-screen-row.tsx). Every other export is the
// phone's own, listed here (settings-catalog.canvaskit.test.ts fails when the phone's file gains one this file lacks).
import { fullScreenSearched } from "../../ui/web/full-screen.ts";
import { releaseChecksOffered } from "../../ui/web/release-checks.ts";
import { wakeLockOffered } from "../../ui/web/wake-lock.ts";
import { en } from "../../ui/words/en/index.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";
import { panelGroupsFor as phonePanelGroupsFor, searchSettings as phoneSearchSettings, shown as phoneShown, type PanelGroup, type SearchHit, type SettingId, type SettingsPlatform } from "./settings-catalog";

export {
  CATEGORIES,
  categoriesFor,
  categoryOf,
  categorySummary,
  drawnFor,
  homeOf,
  ONLINE_ROWS,
  PANEL_BARE_ROWS,
  PANEL_GROUPS,
  PANEL_ROWS,
  quickSetups,
  settingKeywords,
  settingTitles,
  setupInUse,
} from "./settings-catalog";
export type { Category, CategoryDef, CategoryId, PanelGroup, QuickSetup, SearchHit, SettingId, SettingsPlatform } from "./settings-catalog";

/** A page cannot stop or hear another app's audio, so no web build draws Pause other apps' audio, a phone's or a tablet's included (the phone's file hides it for a computer only). */
export function shown(id: SettingId, platform: SettingsPlatform): boolean {
  return id !== "stopOtherAudio" && phoneShown(id, platform);
}

export function rowsFor(rows: readonly SettingId[], platform: SettingsPlatform): SettingId[] {
  return rows.filter((id) => shown(id, platform) && (id !== "checkUpdates" || releaseChecksOffered()) && (id !== "awake" || wakeLockOffered()));
}

export function panelGroupsFor(platform: SettingsPlatform, hasAlways: boolean, online = false, w: Words = wordsNow()): PanelGroup[] {
  return phonePanelGroupsFor(platform, hasAlways, online, w, rowsFor);
}

export function searchSettings(query: string, platform: SettingsPlatform, w: Words = wordsNow()): SearchHit[] {
  const hits = phoneSearchSettings(query, platform, w).filter((hit) => !(hit.kind === "setting" && hit.id === "stopOtherAudio"));
  const withChecks = releaseChecksOffered() ? hits : hits.filter((hit) => !(hit.kind === "setting" && hit.id === "checkUpdates"));
  const found = wakeLockOffered() ? withChecks : withChecks.filter((hit) => !(hit.kind === "setting" && hit.id === "awake"));
  const withSaves = process.env.EXPO_PUBLIC_WEBAPP === "1" ? withPageWords(query, found, "saves", `${w.catWordsSavesWeb} ${en.catWordsSavesWeb}`) : found;
  return fullScreenSearched(query) ? withPage(withSaves, "look") : withSaves;
}

// The web app's Saves page holds the install row beside the backup: a query made of the words that name it (play/chrome/web/saves-words.ts) finds the page, after the settings.
function withPageWords(query: string, hits: SearchHit[], id: "saves", pageWords: string): SearchHit[] {
  const asked = query.toLowerCase().split(/\s+/).filter(Boolean);
  return asked.length > 0 && asked.every((word) => pageWords.includes(word)) ? withPage(hits, id) : hits;
}

// A page found by rows the catalog does not list (Saves above; the desktop's Appearance, whose Full screen row the results also draw: src/screens/settings/home.canvaskit.tsx), after the settings.
function withPage(hits: SearchHit[], id: "saves" | "look"): SearchHit[] {
  return hits.some((hit) => hit.kind === "category" && hit.id === id) ? hits : [...hits, { kind: "category", id }];
}
