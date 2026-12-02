// The settings catalog on the web and the desktop: the phone's settings-catalog.ts (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name), except that a search never finds Check for new versions in the web app, which draws no such row, nor Keep screen awake in a browser without the Screen Wake Lock (setting-row.canvaskit.tsx). Every other export is the
// phone's own, listed here (settings-catalog.canvaskit.test.ts fails when the phone's file gains one this file lacks).
import { releaseChecksOffered } from "../../ui/web/release-checks.ts";
import { wakeLockOffered } from "../../ui/web/wake-lock.ts";
import { searchSettings as phoneSearchSettings, type SearchHit, type SettingsPlatform } from "./settings-catalog";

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
  rowsFor,
  SETTING_KEYWORDS,
  SETTING_TITLES,
  setupInUse,
  shown,
} from "./settings-catalog";
export type { Category, CategoryId, QuickSetup, SearchHit, SettingId, SettingsPlatform } from "./settings-catalog";

export function searchSettings(query: string, platform: SettingsPlatform): SearchHit[] {
  const hits = phoneSearchSettings(query, platform);
  const withChecks = releaseChecksOffered() ? hits : hits.filter((hit) => !(hit.kind === "setting" && hit.id === "checkUpdates"));
  return wakeLockOffered() ? withChecks : withChecks.filter((hit) => !(hit.kind === "setting" && hit.id === "awake"));
}
