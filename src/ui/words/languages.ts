// The menu languages (the Language setting, src/ui/table-settings.ts). Each is named in itself, so a player who cannot read the menus finds theirs.
export const LANGUAGE_OPTIONS = ["en", "it", "es", "de"] as const;
export type Language = (typeof LANGUAGE_OPTIONS)[number];

export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = { en: "English", it: "Italiano", es: "Español", de: "Deutsch" };
