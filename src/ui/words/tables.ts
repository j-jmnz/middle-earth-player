// The menu words of each language, read from the compiled catalogues (docs/architecture.md, Menu words): one `I18n` instance per language, made once with its messages loaded and its locale
// active, and one typed table over it (`generated/words.ts`, from the English catalogue). Each table is one object that is built on first use and never changes.
import "./plural-rules";
import { setupI18n, type I18n } from "@lingui/core";

import { CATALOGUES } from "./generated/catalogues.ts";
import { makeWords, type Words } from "./generated/words.ts";
import { LANGUAGE_OPTIONS, numberLocale, type Language } from "./languages.ts";

function instanceOf(language: Language): I18n {
  const messages = CATALOGUES[language];
  if (messages === undefined) throw new Error(`the language ${language} has no catalogues (pnpm words build)`);
  return setupI18n({ locale: language, locales: numberLocale(language), messages: { [language]: messages } });
}

/** The words of every language in the Language setting. A language's table is built the first time it is read and kept, so each is one stable object and the other languages cost nothing until used. */
export function wordTables(): Readonly<Record<Language, Words>> {
  const built = new Map<Language, Words>();
  const tables = {} as Record<Language, Words>;
  for (const language of LANGUAGE_OPTIONS) {
    Object.defineProperty(tables, language, {
      enumerable: true,
      get: () => {
        let table = built.get(language);
        if (table === undefined) {
          table = makeWords(instanceOf(language));
          built.set(language, table);
        }
        return table;
      },
    });
  }
  return Object.freeze(tables);
}

export type { Words };
