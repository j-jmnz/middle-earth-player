// The menu words of each language, read from the compiled catalogues (docs/architecture.md, Menu words): one `I18n` instance per language, made once with its messages loaded and its locale
// active, and one typed table over it (`generated/words.ts`, from the English catalogue). Each table is one object that is built here and never changes.
import "./plural-rules.ts";
import { setupI18n, type I18n } from "@lingui/core";

import { CATALOGUES } from "./generated/catalogues.ts";
import { makeWords, type Words } from "./generated/words.ts";
import { LANGUAGE_OPTIONS, type Language } from "./languages.ts";

function instanceOf(language: Language): I18n {
  const messages = CATALOGUES[language];
  if (messages === undefined) throw new Error(`the language ${language} has no catalogues (pnpm words build)`);
  return setupI18n({ locale: language, messages: { [language]: messages } });
}

/** The words of every language in the Language setting. */
export function wordTables(): Readonly<Record<Language, Words>> {
  return Object.fromEntries(LANGUAGE_OPTIONS.map((language) => [language, makeWords(instanceOf(language))])) as Record<Language, Words>;
}

export type { Words };
