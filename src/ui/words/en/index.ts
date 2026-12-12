// Every area's English words, one object. A new area is a file here and in it/, added to AREAS and spread into `en` (docs/design-system.md, Settings).
import { settings } from "./settings.ts";
import { settingsPages } from "./settings-pages.ts";
import { settingsStorage } from "./settings-storage.ts";
import { sheets } from "./sheets.ts";
import { browser } from "./browser.ts";
import { update } from "./update.ts";
import { account } from "./account.ts";
import { home } from "./home.ts";
import { campaign } from "./campaign.ts";

export const AREAS = { settings, settingsPages, settingsStorage, sheets, browser, update, account, home, campaign } as const;
export const en = { ...settings, ...settingsPages, ...settingsStorage, ...sheets, ...browser, ...update, ...account, ...home, ...campaign };
