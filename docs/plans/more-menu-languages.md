# Plan: French and Portuguese menus

The menus, settings, sheets and spoken labels gain Français and Português (Brasil) beside English, Italiano, Español and Deutsch (user instruction, 2026-12-15). Card names, card text, card pictures, the engine's rule windows and game sentences stay English, as card names and card text do in the other languages. How the menu words are built, the catalogues, the typed table, the glossaries and the checks are in `docs/architecture.md` (Menu words). French and Portuguese follow Spanish and German (user instruction, 2026-12-17).

## Decisions

- **Menus only** (user instruction, 2026-12-15). No card pictures and no card text in French and Portuguese. Spanish and German pictures are a separate download (`docs/architecture.md`, Language pictures on every platform).
- **The agent translates** (user instruction, 2026-12-15). No outside translator or translation service. Each language's game terms come from that language's printed edition, researched online as `.claude/rules/authority.md` (Open points) says, never from memory.
- **The editions**: French and Portuguese as printed in Brazil, so the language is `pt-BR` (to confirm in the glossary task).
- **The default stays English** (user instruction, 2026-12-17), and the app does not guess the language from the device.

## 1. The Language list row

Six names do not fit the Language row's segmented switch, which holds two to four options, so the row becomes a list before a fifth language joins `LANGUAGE_OPTIONS`. It is a new pattern in the design system, so `designer` builds it and `docs/design-system.md` (Settings, Appearance) describes it.

## 2. A glossary for each language

For each language, before its words: research the printed edition's terms online (the publisher's rules PDF, the card types, spheres, phases, keywords, stats and zone names) and write `src/ui/words/messages/<lang>/GLOSSARY.md` in the form of the Spanish and German ones, with the house choices (the register, quotation marks, the French spaces before `: ; ? !`). A term the edition does not print is an agent recommendation. The menu-glyphs test gains each language's letters: French é è ê ë à â î ï ô û ù ç œ « » and the narrow no-break space; Portuguese á â ã à é ê í ó ô õ ú ç. A missing glyph is fixed in the font subset or reported to the user, never drawn from a fallback font without notice.

## 3. French

Every catalogue, area by area, against the glossary; then the language joins `LANGUAGE_OPTIONS`, `src/ui/web/click-words.ts` gets its tap-to-click swaps, and `pnpm browser shot` takes every screen at 320 px with Extra large text and at 768 px, and the table at 667 × 375, read for cut and wrapped labels. A label that does not fit gets a shorter word from the glossary first, and a layout change only through `designer`. Then `ux` reviews the shots.

## 4. Portuguese (Brazil)

As section 3.

## Not in this plan

- Card names, card text, card pictures, rules booklets, game sentences (`src/play/words`), the engine's rule windows and step notes, and the table's printed zone labels. They stay English in every language.
- Right-to-left scripts.

## Open for the user

- **A native reader for each language**, if you have one. The agent's translation ships without one, but a reader before a release would find a phrase that is correct but unnatural.
