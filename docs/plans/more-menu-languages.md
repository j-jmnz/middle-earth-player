# Plan: German, Spanish, French and Portuguese menus

The menus, settings, sheets and spoken labels gain four languages beside English and Italian: Deutsch, Español, Français and Português (user instruction, 2026-12-15). Card names, card text, card pictures, the engine's rule windows and game sentences stay English, as they do in Italian (`docs/architecture.md`, Menu words).

Part A (sections 1 to 3) moves the words table from TypeScript functions to Lingui and ICU messages in `.po` catalogues, with no change a player sees. Part B (sections 4 to 8) writes the four languages. Part C (section 9) is the guards and docs. `orchestrator` runs them in order. Spanish and German come first, with English and Italian; French and Portuguese follow (user instruction, 2026-12-17). The work is on top of the Italian menus (#557). It settles #588.

## Decisions

- **Menus only** (user instruction, 2026-12-15). No card pictures and no card text in the new languages.
- **The agent translates** (user instruction, 2026-12-15). No outside translator or translation service. Each language's game terms come from that language's printed edition, researched online as `.claude/rules/authority.md` (Open points) says, never from memory.
- **The editions**: Spanish as localised by Edge Studio and distributed by Asmodee Spain; German by Heidelberger Spieleverlag and, for the revised core set, Asmodee Germany (both confirmed from their rulebooks); French and Portuguese as printed in Brazil, so the language is `pt-BR` (to confirm in section 4).
- **Lingui, with ICU messages compiled at build time** (user instruction, 2026-12-15). Each word is an ICU MessageFormat string (`{n, plural, one {# card} other {# cards}}`) in a `.po` catalogue. `lingui compile` turns the catalogues into JavaScript at build time, so the app ships `@lingui/core` and no message parser. Translation tools (Crowdin, Weblate) read `.po` directly, if they are ever used.
- **Explicit ids, not extraction.** The message id is today's key (`deckCards`). English is the source catalogue, written by hand, not extracted from source by `lingui extract`, because the menu words already live in one table and not beside each component.
- **A typed table in front of Lingui.** Call sites stay as they are: `useWords()` in a render, `wordsNow()` at event time, and `w.key({ n })`. A generated file (`src/ui/words/generated/words.ts`) gives each id its type from the English message: a string, or a function of its named values. Each function calls `i18n._(id, values)` on the language's own `I18n` instance. Lingui does not check that a translation uses the same values as English, so a test does (section 9).
- **Named values.** A message names its values (`{seat}`, `{name}`), so a translator can put them in any order. Call sites move once from `w.key(a, b)` to `w.key({ a, b })`.
- **The default stays English** (user instruction, 2026-12-17), and the app does not guess the language from the device.

## 1. Lingui and the typed table

- Add `@lingui/core`, `@lingui/cli` and `lingui.config.ts`: the locales `en`, `it`, `de`, `es`, `fr` and `pt-BR`, the source locale `en`, one catalogue per language and area (`src/ui/words/messages/<lang>/<area>.po`), and compiled output in TypeScript. The React bindings (`@lingui/react`) and the macros are not needed, because no component calls Lingui directly.
- `pnpm words build` runs `lingui compile --strict` (a missing translation fails it) and writes the typed table from the English catalogue. `pnpm data build` and `pnpm data check` run it, so CI fails on a stale file. The compiled and generated files are committed, like `src/effects/generated`.
- One `I18n` instance per language, made once, each with its compiled messages loaded and activated. Each language's table is one object that never changes, so `useWords()` stays a stable selector and the React Compiler check stays at zero bailouts.
- **Plurals on the phone.** Lingui chooses a plural form with `Intl.PluralRules`. Check it in the Hermes engine of the app's React Native version on Android and iOS, with a test on the Android emulator build or a source that names that version. If it is missing, load `@formatjs/intl-pluralrules/polyfill-force` with the data of the six locales only, before the first word is read. Record what was found in the commit body.
- Measure the phone bundle before and after (`pnpm test phone-bundle`) and put both numbers in the commit body.
- In the typed table, a key that holds no value is a string and a key that holds values is a function of one object of named values. A language with a missing key fails `lingui compile --strict`; an extra key or a value name English lacks fails the section 9 test.
- Section 1 adds no language and changes no screen. It ends with Lingui set up, the typed table and its tests (every ICU form, a broken brace, an unknown value, the plural forms of each of the six languages).

## 2. English and Italian into catalogues

- A one-off script (scratch, not committed) writes the English and Italian catalogues from `src/ui/words/en` and `src/ui/words/it`. Each function key becomes an ICU message. The `plural()` helper becomes `plural`. A list joined with "and" becomes a list value that the call site formats with one shared helper (`listWords`), because ICU has no list form.
- A codemod moves every call site to named values. `pnpm typecheck` finds any call it misses.
- An equality test, deleted at the end of this section, calls each old function and each compiled message with the same sample values (counts 0, 1, 2 and 5, and a long name) and requires the same text in both languages. Then the old `en/` and `it/` TypeScript tables are deleted.
- The Italian glossary moves out of the comment at the top of `it/index.ts` into `src/ui/words/messages/it/GLOSSARY.md`, with the source of each term. Its open terms are checked against the Italian edition: "aggiunta" for attachment (the edition may print "Connessione") and "tappa" for a quest stage.
- No screen changes: a text dump of every screen in `pnpm browser shot --ids`, in English and in Italian, is the same before and after.

## 3. The Language setting for six languages

- `LANGUAGE_OPTIONS` (`src/ui/words/languages.ts`) gains `de`, `es`, `fr` and `pt-BR`, each named in its own language: Deutsch, Español, Français and Português (Brasil). A language joins the options only when its catalogue is complete, so a part-done language is never offered.
- The Language row in Settings, Appearance becomes a list, because six names do not fit the row's segments at 320 px.
- The web build sets `<html lang>` from the setting (today it is always `en`). A screen reader then uses that language's voice, and the browser hyphenates long German words where `hyphens: auto` is set.
- `src/ui/web/click-words.ts` gets the tap-to-click swaps of each language.

## 4. A glossary for each language

For each language, before its words: research the printed edition's terms online (the publisher's rules PDF, the card types, spheres, phases, keywords, stats and zone names) and write `src/ui/words/messages/<lang>/GLOSSARY.md`. It covers every term in the Italian glossary, with the source URL of each, and the house choices (the register, quotation marks, the French spaces before `: ; ? !`). A term the edition does not print is marked `recommended` with its reason. The menu-glyphs test gains each language's letters: German ä ö ü ß „ “; French é è ê ë à â î ï ô û ù ç œ « » and the narrow no-break space; Spanish á é í ó ú ñ ü ¿ ¡; Portuguese á â ã à é ê í ó ô õ ú ç. A missing glyph is fixed in the font subset or reported to the user, never drawn from a fallback font without notice.

## 5. Spanish

The whole catalogue in one task, area by area as Italian was moved, with one commit for each group of areas. Then `pnpm browser shot` of every screen at 320 px with Extra large text and at 768 px, and of the table at 667 × 375, read for cut and wrapped labels. German (section 6) is the longest of the six. A label that does not fit gets a shorter word from the glossary first, and a layout change only through `designer`. Then `ux` reviews the shots.

## 6. German

As section 5.

## 7. French

As section 5.

## 8. Portuguese (Brazil)

As section 5.

## 9. Guards and docs

- `scripts/checks/menu-words.test.ts` stays and reads the same folders. A new test fails when a catalogue misses a key, has a key English lacks, names a value English does not pass, or fails to parse.
- `docs/architecture.md`, Menu words: Lingui, the `.po` catalogues, the typed table, named values and the glossaries. The About page's licence list names the new packages, if that list names packages. `.claude/rules/code-standards.md` keeps its one line. `docs/design-system.md` gets the Language list row. `docs/brief.md`, Product, names the six languages.
- `PRIVACY.md` does not change: no new request and no new stored data beyond the setting's value.

## Not in this plan

- Card names, card text, card pictures, rules booklets, game sentences (`src/play/words`), the engine's rule windows and step notes, and the table's printed zone labels. They stay English in every language.
- A seventh language. Once Part A is done, a language is a glossary, one catalogue folder and a fit review.
- Right-to-left scripts.

## Open for the user

- **A native reader for each language**, if you have one. The agent's translation ships without one, but a reader before a release would find a phrase that is correct but unnatural.
