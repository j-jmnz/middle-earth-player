// The menu words (docs/architecture.md, Menu words): the table for the Language setting. `useWords()` is for a render; `wordsNow()` for code that speaks outside one (an announcement, a sheet
// built in a handler), read at the moment it speaks and never at import time.
import { useStore } from "zustand";

import { tableSettings } from "../table-settings.ts";
import type { Language } from "./languages.ts";
import { wordTables, type Words } from "./tables.ts";

export type { Words } from "./tables.ts";
export type { WordGroup } from "./generated/words.ts";
export type WordKey = keyof Words;
export { LANGUAGE_NAMES, LANGUAGE_OPTIONS, type Language } from "./languages.ts";
export { groupWord, listWords } from "./list.ts";

/** The tables by language. Each object is built once and never changes, so a selector that returns one is stable. */
export const TABLES: Readonly<Record<Language, Words>> = wordTables();

/** The words for the Language setting; the component re-renders only when the language changes. */
export function useWords(): Words {
  return useStore(tableSettings, (state) => TABLES[state.settings.language]);
}

/** The words for the Language setting now, for code that runs outside a render. */
export function wordsNow(): Words {
  return TABLES[tableSettings.getState().settings.language];
}
