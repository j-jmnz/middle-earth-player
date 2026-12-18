// What the Settings screens list (docs/architecture.md, Fan-made pictures on the phone and the desktop): the platform's own (play/chrome/settings-platform.ts) with Storage added in the phone and the desktop app once the build lists
// pictures to download, fan-made, official or Italian (docs/architecture.md, Official pictures on the phone and the desktop; Fan-made pictures on the phone and the desktop; Language pictures on every platform), since that page holds only them. The web app lists Storage already; a build with no listed picture lists exactly what the platform does.
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import type { SettingsPlatform } from "../../play/chrome/settings-catalog";
import { ACCOUNT_SERVER_LIVE, onlinePlayLive } from "../account/host";
import { STATS_SERVER_LIVE } from "../stats/host";
import { fanMadeDownloads } from "../images/fan-made/available";
import { languageDownloads } from "../images/language/available";
import { officialDownloads } from "../images/official/available";

const ACCOUNTS_PLATFORM: SettingsPlatform = { ...SETTINGS_PLATFORM, accounts: ACCOUNT_SERVER_LIVE, statistics: STATS_SERVER_LIVE, onlinePlay: onlinePlayLive() };

/** The Storage row's title on the first page: the official pictures' where the build downloads them or has only the Italian pictures to offer, else the fan-made pictures' (the catalog says it in the language: settings-catalog.ts, categorySummary). */
export const STORAGE_TITLE = officialDownloads() || (languageDownloads() && !fanMadeDownloads()) ? "official" : "fan-made";

export const SCREEN_PLATFORM: SettingsPlatform = fanMadeDownloads() || officialDownloads() || languageDownloads() ? { ...ACCOUNTS_PLATFORM, storage: true, storageSummary: STORAGE_TITLE } : ACCOUNTS_PLATFORM;
