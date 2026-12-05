// The settings catalog on the web and the desktop: the phone's settings-catalog.ts (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name), except that a search never finds Check for new versions in the web app, which draws no such row, nor Keep screen awake in a browser without the Screen Wake Lock, which the pages and the table's panel do not draw either (rowsFor; setting-row.canvaskit.tsx for About's own row), and that a
// search for full screen finds Look in the desktop app, whose page ends with that row (src/screens/settings/page.canvaskit.tsx). Every other export is the
// phone's own, listed here (settings-catalog.canvaskit.test.ts fails when the phone's file gains one this file lacks).
import { fullScreenOffered } from "../../ui/web/full-screen.ts";
import { releaseChecksOffered } from "../../ui/web/release-checks.ts";
import { wakeLockOffered } from "../../ui/web/wake-lock.ts";
import { SAVES_SEARCH_WORDS } from "./web/saves-words.ts";
import { searchSettings as phoneSearchSettings, shown as phoneShown, type SearchHit, type SettingId, type SettingsPlatform } from "./settings-catalog";

export {
  ACCESSIBILITY_LINE,
  CATEGORIES,
  categoriesFor,
  categoryOf,
  categorySummary,
  homeOf,
  isCategoryId,
  PANEL_ROWS,
  quickSetups,
  SETTING_KEYWORDS,
  SETTING_TITLES,
  setupInUse,
} from "./settings-catalog";
export type { Category, CategoryId, QuickSetup, SearchHit, SettingId, SettingsPlatform } from "./settings-catalog";

/** A page cannot stop or hear another app's audio, so no web build draws Stop other audio, a phone's or a tablet's included (the phone's file hides it for a computer only). */
export function shown(id: SettingId, platform: SettingsPlatform): boolean {
  return id !== "stopOtherAudio" && phoneShown(id, platform);
}

export function rowsFor(rows: readonly SettingId[], platform: SettingsPlatform): SettingId[] {
  return rows.filter((id) => shown(id, platform) && (id !== "checkUpdates" || releaseChecksOffered()) && (id !== "awake" || wakeLockOffered()));
}

export function searchSettings(query: string, platform: SettingsPlatform): SearchHit[] {
  const hits = phoneSearchSettings(query, platform).filter((hit) => !(hit.kind === "setting" && hit.id === "stopOtherAudio"));
  const withChecks = releaseChecksOffered() ? hits : hits.filter((hit) => !(hit.kind === "setting" && hit.id === "checkUpdates"));
  const found = wakeLockOffered() ? withChecks : withChecks.filter((hit) => !(hit.kind === "setting" && hit.id === "awake"));
  const withSaves = process.env.EXPO_PUBLIC_WEBAPP === "1" ? withPageWords(query, found, "saves", SAVES_SEARCH_WORDS) : found;
  return fullScreenOffered() ? withPageWords(query, withSaves, "look", FULL_SCREEN_SEARCH_WORDS) : withSaves;
}

// What a search for Look also matches in the desktop app, whose Look page ends with Full screen (not a catalog row, so the search cannot find the row itself).
const FULL_SCREEN_SEARCH_WORDS = "full screen fullscreen window windowed f11";

// A page that holds rows the catalog does not list: the web app's Saves page (the install row, the backup and the pictures; play/chrome/web/saves-words.ts) and the desktop's Look
// (Full screen). A query made of the words that name them finds the page, after the settings.
function withPageWords(query: string, hits: SearchHit[], id: "saves" | "look", pageWords: string): SearchHit[] {
  const asked = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (asked.length === 0 || hits.some((hit) => hit.kind === "category" && hit.id === id)) return hits;
  return asked.every((word) => pageWords.includes(word)) ? [...hits, { kind: "category", id }] : hits;
}
