// The menu languages (the Language setting, src/ui/table-settings.ts). Each is named in itself, so a player who cannot read the menus finds theirs.
export const LANGUAGE_OPTIONS = ["en", "it", "es", "de", "fr", "pt"] as const;
export type Language = (typeof LANGUAGE_OPTIONS)[number];

export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = { en: "English", it: "Italiano", es: "Español", de: "Deutsch", fr: "Français", pt: "Português (Brasil)" };

/** The tag a screen reader and the browser read a language by: Portuguese is the Brazilian edition's. */
export const languageTag = (language: Language): string => (language === "pt" ? "pt-BR" : language);

/** The locale a language's numbers are written in: French as in Canada, which groups digits with U+00A0. The menu faces have no glyph for the U+202F of `fr`. */
export const numberLocale = (language: Language): string => (language === "fr" ? "fr-CA" : language);

// The languages a player can show the card pictures in (the Card pictures list of Settings, Language): English, which the app carries, and each language with pictures to download (src/screens/images/language/files.ts,
// LANGUAGE_CODES, which scripts/checks/language-codes.test.ts holds equal). It is a setting of its own: the menus may be in one language and the pictures in another.
export const PICTURE_LANGUAGE_OPTIONS = ["en", "it", "es", "de"] as const;
export type PictureLanguage = (typeof PICTURE_LANGUAGE_OPTIONS)[number];
