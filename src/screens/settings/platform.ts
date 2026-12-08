// What the Settings screens list (docs/architecture.md, Fan-made pictures on the phone and the desktop): the platform's own (play/chrome/settings-platform.ts) with Storage added in the phone and the desktop app once the build lists
// fan-made pictures to download, since that page holds only them. The web app lists Storage already; a build with no listed picture lists exactly what the platform does.
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import type { SettingsPlatform } from "../../play/chrome/settings-catalog";
import { ACCOUNT_SERVER_LIVE } from "../account/host";
import { fanMadeDownloads } from "../images/fan-made/available";
import { FAN_MADE_TITLE } from "../images/fan-made/words";

const ACCOUNTS_PLATFORM: SettingsPlatform = { ...SETTINGS_PLATFORM, accounts: ACCOUNT_SERVER_LIVE };

export const SCREEN_PLATFORM: SettingsPlatform = fanMadeDownloads() ? { ...ACCOUNTS_PLATFORM, storage: true, storageSummary: FAN_MADE_TITLE } : ACCOUNTS_PLATFORM;
