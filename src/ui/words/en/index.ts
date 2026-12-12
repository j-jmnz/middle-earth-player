// Every area's English words, one object. A new area is a file here and in it/, added to AREAS and spread into `en` (docs/design-system.md, Settings).
import { settings } from "./settings.ts";
import { settingsPages } from "./settings-pages.ts";
import { settingsStorage } from "./settings-storage.ts";

export const AREAS = { settings, settingsPages, settingsStorage } as const;
export const en = { ...settings, ...settingsPages, ...settingsStorage };
