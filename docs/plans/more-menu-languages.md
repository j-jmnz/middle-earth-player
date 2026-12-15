# Plan: German, Spanish, French and Portuguese menus

The menus, settings, sheets and spoken labels gain four languages beside English and Italian: Deutsch, Español, Français and Português (user instruction, 2026-12-15). Card names, card text, card pictures, the engine's rule windows and game sentences stay English, as they do in Italian (`docs/architecture.md`, Menu words).

Part A (sections 1 to 3) moves the words table from TypeScript functions to ICU messages in catalogue files, with no change a player sees. Part B (sections 4 to 8) writes the four languages. Part C (section 9) is the guards and docs. `orchestrator` runs them in order. This plan needs the Italian menus on `main` first.

## Decisions

- **Menus only** (user instruction, 2026-12-15). No card pictures and no card text in the new languages.
- **The agent translates** (user instruction, 2026-12-15). No outside translator or translation service. Each language's game terms come from that language's printed edition, researched online as `.claude/rules/authority.md` (Open points) says, never from memory.
- **The editions**: German (Heidelberger Spieleverlag), Spanish (Edge Entertainment, Spain), French (Edge Entertainment, France) and Portuguese as printed in Brazil (Galápagos Jogos), so the language is `pt-BR`. Section 4 confirms each publisher from its sources before the glossary is written.
- **ICU messages, compiled at build time.** Each word is an ICU MessageFormat string (`{n, plural, one {# card} other {# cards}}`). A build step compiles every catalogue into plain TypeScript functions, so the app ships no message parser and no runtime library, and the phone bundle grows only by the words. Plural rules come from CLDR through `make-plural` at build time, so nothing depends on `Intl.PluralRules` in Hermes.
- **No i18n library.** Lingui and i18next find strings by extracting them from source or by string keys at run time. This app already has a typed key table, and its call sites stay as they are: `useWords()` in a render, `wordsNow()` at event time. Section 1 compares Lingui's compile step against the in-repo compiler on bundle size and React Compiler bailouts, and records the result in its commit body. Lingui is used only if it wins on both.
- **Named values.** A message names its values (`{seat}`, `{name}`), so a translator can put them in any order. Call sites move once from `w.key(a, b)` to `w.key({ a, b })`.
- **The default stays English**, and the app does not guess the language from the device, as the Italian plan decided. Open for the user.

## 1. The catalogues and the compiler

- One catalogue per language and area: `src/ui/words/messages/<lang>/<area>.json`, with each key mapped to an ICU string. English is the source: its catalogue says which keys exist and which values each one takes.
- `pnpm words build` compiles the catalogues into `src/ui/words/generated/<lang>.ts` (`plural`, `select`, `selectordinal` and `#`, with `make-plural` rules for each language) and writes the `Words` type from English. `pnpm data build` and `pnpm data check` run it, so CI fails on a stale file. The generated files are committed, like `src/effects/generated`.
- A key that holds no value compiles to a string. A key that holds values compiles to a function that takes one object of named values. `WordsOf` stays: a language with a missing key, an extra key or a value name English lacks fails the build, not only typecheck.
- Section 1 adds no language and changes no screen. It ends with the compiler, its tests (every ICU form, a broken brace, an unknown value, the plural forms of each of the six languages) and the Lingui comparison.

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

## 5. German

The whole catalogue in one task, area by area as Italian was moved, with one commit for each group of areas. Then `pnpm browser shot` of every screen at 320 px with Extra large text and at 768 px, and of the table at 667 × 375, read for cut and wrapped labels. German is the longest of the six. A label that does not fit gets a shorter word from the glossary first, and a layout change only through `designer`. Then `ux` reviews the shots.

## 6. French

As section 5.

## 7. Spanish

As section 5.

## 8. Portuguese (Brazil)

As section 5.

## 9. Guards and docs

- `scripts/checks/menu-words.test.ts` stays and reads the same folders. A new test fails when a catalogue misses a key, has a key English lacks, names a value English does not pass, or fails to parse.
- `docs/architecture.md`, Menu words: the catalogues, the compiler, named values and the glossaries. `.claude/rules/code-standards.md` keeps its one line. `docs/design-system.md` gets the Language list row. `docs/brief.md`, Product, names the six languages.
- `PRIVACY.md` does not change: no new request and no new stored data beyond the setting's value.

## Not in this plan

- Card names, card text, card pictures, rules booklets, game sentences (`src/play/words`), the engine's rule windows and step notes, and the table's printed zone labels. They stay English in every language.
- A seventh language. Once Part A is done, a language is a glossary, one catalogue folder and a fit review.
- Right-to-left scripts.

## Open for the user

- **The default language.** It stays English. The app could pick the device's language on first launch when it is one of the six.
- **A native reader for each language**, if you have one. The agent's translation ships without one, but a reader before a release would find a phrase that is correct but unnatural.
