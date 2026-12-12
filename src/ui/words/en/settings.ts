// The Settings area's words in English (docs/design-system.md, Settings). A key is unique across the areas and used by a file outside
// src/ui/words (words.test.ts); the Italian entry is in it/settings.ts, typed against this file.
import type { Word } from "../types.ts";

export const settings = {
  languageTitle: "Language",
  languageLine: "The language of the menus. Card names and game text stay as printed.",
} satisfies Record<string, Word>;
