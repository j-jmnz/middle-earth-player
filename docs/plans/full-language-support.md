# Plan: the whole game in Italian and Spanish

Not built. The menus are translated and some card pictures can be downloaded (`docs/architecture.md`, Menu words and Language pictures on every platform). This plan translates the rest: card names and card text, the sentences the table writes, the campaign texts and the rules. Italian and Spanish come first. German, French and Portuguese keep translated menus and join later by the same steps (Adding a language).

## What full support means

A player who picks Italiano or Español reads no English on any screen, for every scenario the plan has reached. A screen reader says no English either. These stay as they are:

- The engine, the effect records, the saves, the goldens and the online protocol. They hold codes and English names, and two players at one online table can each read their own language.
- RingsDB deck text. Export writes English names; import reads English names and codes.
- News, release notes, the Discord posts and the website guide.
- The words a player typed: deck names, chat messages.

## What is left to translate

Counted on 2026-12-24 with scratch scripts. The counts of code strings are estimates.

| Text | Where it lives | Size for each language |
| --- | --- | --- |
| Card names | `data/cards` | about 4,400 names |
| Card text | the printed-text ledger, `data/printed` | 11,600 lines, 208,000 words |
| Traits, types, spheres, encounter sets | `data/cards` | 323 traits, 23 types, 390 sets |
| Choice sentences written as data | `src/play/words/asks` | 2,700 strings, 39,000 words |
| Sentences built in code | `src/play/words` | 3,300 strings, half with values |
| Dials, log, sheets, phase notes, previews | `src/play/readouts`, `store`, `choice`, `cards`, `phases` | 1,800 strings |
| Campaign and briefing texts | `src/campaign` | 700 strings |
| Refusals and engine words | `src/rules` | up to 300 strings |
| Rules spans | `data/rules/entries.json` | 967 spans, 90,000 words |

The card text is mostly transcription and translation. The sentences built in code are the engineering work, because they are put together from English pieces ("a" or "an", a plural with an s, "non-unique Noldor ally").

## Sources found

Checked on 2026-12-24 with a few requests to each site. Coverage is from a sample of two or three cards in each pack.

| Source | Spanish | Italian |
| --- | --- | --- |
| Official player cards | Susurros del Bosque Viejo: 852 cards, pinned today, with names | The Italian community's server: about 440 cards |
| Official encounter and quest cards | Susurros del Bosque Viejo, `/images/cartasenc/<code>.png`, side B `<code>.B.png`: about 2,000 cards. The `spanish` adapter does not ask this folder | The same server: about 770 cards |
| Packs with no card in the sample | Nightmare decks, the standalone scenarios after the main line, the campaign expansions' own cards, MotKA | The Hobbit and Lord of the Rings saga packs, everything after Angmar Awakened, the Nightmare decks |
| Campaign cards of the revised boxes | Asmodee Spain's PDFs (`Cartas_Campana_ESDLA_LCG*.pdf`) have a text layer | None found |
| Fan-made cards (ALeP) | ALeP's Drive folder: 15 set folders | The same folder: 16 set folders |
| Rules | Asmodee Spain's PDFs with a text layer: Learn to Play, Rules Reference, FAQ 1.9, and booklets for MEC107, MEC109 and MEC112; more booklets are listed | ALeP's rules PDFs. No official PDF found; a fan FAQ 1.8 on goblins.net refuses automated requests |

`data/raw/italian/files.json` is out of date: it lists 146 files of the core set, and the server now answers for 36 of our packs. A new `pnpm data sync italian` gives players those pictures with no other work.

The Spanish scans are 336 x 480 px. Three were read by eye for this plan (01091, 01119, 145032) and every word was legible.

## Decisions for the user

Each has a recommendation, and the work assumes it until the user says otherwise.

1. **Cards never printed in the language.** Most of the Italian pool and the Spanish Nightmare decks have no printed translation. Recommended: the project translates them with the printed edition's own terms, and the Card screen says "Traduzione non ufficiale" or "Traducción no oficial". The other choice is to leave those cards, and so their scenarios, in English.
2. **One language for all words.** Recommended: the Menus choice on Settings, Language becomes the language of every word, card names and card text included. Card pictures stay a choice of their own, as today.
3. **The community scans as a text source.** The project keeps no copy of the Italian pictures (`docs/brief.md`, Card images). Reading their text and committing the words is a new use. Recommended: the user asks the owner of the Italian server and the Susurros site before section 3 starts, and the app credits both. Asking also settles whether the Spanish encounter pictures may be served from `https://ringsplayer.app`.
4. **Who reads it.** An agent cannot stand in for a native speaker. Recommended: one Italian and one Spanish player read the glossary and the pilot (section 4) before the rest is translated. For Italian they check first "aggiunta" for attachment (the printed edition may say "Connessione") and "tappa" for a quest stage.

## Rules of the design

- **English stays the identity.** The engine and the effect records find cards by English name (`printed.name === ...`), so nothing translated enters `ctx.cards`. A translation is looked up by code at the moment a word is shown.
- **One door for names and lines.** Every shown name goes through `shownName` or the `names` object the words files already receive (`ChoiceNames`, `LogNames`); every shown line through `ledgerLine` and `sideText`. About 80 places in `src/play`, `src/screens` and `src/campaign` read a name straight from the printed card today. A test lists the reads that compare names and fails on any other.
- **The language is an argument.** A words function takes the game's words table with its `names`. It reads no global, so the React Compiler's cache and the caches keyed by a state stay right. A cache of sentences adds the language to its key.
- **The line the engine plays wins.** Old printings differ from today's rules text. When a printed translation says something other than the English ledger line, the shown line is corrected and the printed wording is kept under `misprints`, as the English ledger does.
- **No mixed sentence.** A message with no translation is shown whole in English, and the names in it stay English. A scenario's game text switches language only when all of it is translated. Until then its briefing says that the game text is in English.
- **Sentences avoid agreement with a name.** A card name carries no gender the code knows. Write "Descarta {card}" or "Scarta {card}", not a participle that must agree with it.

## 1. Sources and pictures

- `spanish`: ask `/images/cartasenc/` for encounter, quest and campaign cards, both sides. The upscale and its title check run on them; a quest card is landscape, so the title band needs its own place.
- `italian`: sync again. Record the packs the server holds, so a later sync shows what is new.
- `alep`: take the `.Italian` and `.Spanish` folders beside `.English`, joined by the card's UUID, for pictures and rules PDFs. Serve them as the fan-made pictures are served.
- A new source for Asmodee Spain's PDFs, pinned by sha256 like `rules`. List every booklet on the product pages first.
- Look again for Italian printed text: the old Giochi Uniti rulebooks and the saga boxes.
- Update `data/sources.json`, `guide/attribution.md`, the credits on Settings, Language, and `PRIVACY.md` for any new request.

Exit: a player can download the new pictures. This part ships alone and waits for none of the later ones; the Spanish encounter pictures wait for decision 3.

## 2. The store for translated text

- `data/text/<lang>/<group>.json`, with the groups of `data/printed`. An entry has the code, the side, the name, the lines and where they come from: `printed` (with the scan's address and sha256), `publisher` (ALeP) or `translated`. It also has `readBy`, `misprints` and a hash of the English lines it was made from.
- Lines match the English ledger one to one, so `<code>:<side>:<n>` names the same line in every language and a cause in the log finds its text. Player cards and flavor-only sides follow the same rule.
- `data/text/<lang>/terms.json`: traits, types, spheres, keywords, timing words (Forced, Response, Travel), encounter sets, packs, scenario and campaign names. The menu `GLOSSARY.md` files stay the guide for people and cite it.
- `pnpm data text <lang> <scenario | pack | codes>` writes a work bundle: the English lines, the scan, the terms the lines use. `pnpm data text check` runs the checks below; `pnpm data build` packs one module for each language.
- The app loads only the chosen language, as the menu tables do. Measure the size of the phone bundle and the web app's first load before and after; the card text alone is about 1.5 MB for each language before compression.

Checks, each a failing test:

- every line of a finished group is present, and the number of lines matches;
- the English hash matches, so an erratum marks its translations stale;
- the numbers and icon words of a line equal those of the English line;
- a card, trait or keyword named in the English line appears by its name in `terms.json` or its card's entry;
- a line equal to the English one is on a short list with a reason (names such as Gandalf).

## 3. Card names and card text on the screens

- `cardText(code, side, lang)` with fallback to English, read by the Cards tab, the Card screen, decks, briefing, the preview, the table's drawn cards (a card whose picture is missing) and the reader's list.
- Search and sort: a query matches the translated name and the English one, with accents folded. Rows sort by the shown name in the language's order.
- When the picture on screen is in another language than the words, the preview and the Card screen print the picture's name in small type under the shown one.
- Code that reads English text to decide something (`TIMING_WORD` in `table-preview.ts`, `contractSides`, the keyword readers) keeps reading English. Marking such a word in bold uses `terms.json`.
- English shown inside another language is tagged with its language, so a screen reader says it in the right voice.
- Shoot each changed screen in Italian and Spanish at the sizes of `docs/agents/screen-standards.md`.

## 4. The pilot

The core set's player cards and the three core scenarios, complete in both languages: cards, game sentences, briefing, resolution, the log, and the rules spans they cite. Both languages have scans of these cards.

The pilot sets the glossary, the style and the reading order, and proves sections 2, 3 and 5 on real play. The native readers read it here (decision 4). Translate nothing past it until they have.

Exit: a win and a loss of Passage Through Mirkwood, one-handed and two-handed, with no English on the screen or in the spoken text, in both languages.

## 5. Game sentences

First the English moves with no change in what it says, then it is translated.

- **Refactor, one area at a time.** The strings of `src/play` and `src/campaign` move to ICU catalogues in the same form as the menu words, in areas of their own (`game-log`, `game-choice`, `game-<box>`), loaded with the table. A dump of every sentence before and after must be equal; the words tests already print them (`WORDS_DUMP`).
- **Phrases, not fragments.** `list.ts` and `filterNoun` build noun phrases from English words. They become a phrase described as data (kind, trait, unique, cost, count) and one small grammar file for each language that writes it with its article, plural and preposition ("un alleato Noldor", "dell'alleato", "de los aliados"). A message asks for the form it needs.
- **The asks files stay as they are.** Their English is the source. The translations are data beside them, one file for each language and scenario, keyed by the entry's key and field. The template fields (`{card}`, `{picked}`) must match, and the words code puts into them (`{theirs}`, `{forced}`, units) go through the catalogue.
- **Refusals.** The engine returns an English reason that the table shows. It returns an id with values instead, and `src/play` holds the words. No rule changes, so no golden and no `ENGINE_VERSION` moves. If a refusal reaches another player's device, the id is what travels.
- **Stored text.** Look for English sentences written into a save, a run record or an online message. Those become ids, and old rows keep the text they have.

Checks:

- a pseudo-language that puts every translated message in brackets. The card smoke, the encounter smoke and the reader check collect each sentence shown or spoken, and fail on a word outside brackets. This finds what `menu-words.test.ts` cannot, and that test's exceptions for `src/play` go away with it;
- the asks checks (`pnpm test scenario <id> --words`) run for each language that lists the scenario;
- new tests follow `.claude/rules/code-standards.md`, Test cost: they read the games already played and add none.

## 6. The rest of the cards and scenarios

One box at a time, in the order below. A box is done when its cards, asks, campaign texts and scenario names pass every check in both languages; then it joins the list of translated scenarios.

1. Boxes with scans in both languages: the Mirkwood, Dwarrowdelf, Against the Shadow, Ring-maker and Angmar Awakened cycles with their deluxe boxes.
2. The Hobbit and Lord of the Rings saga: Spanish from scans, Italian translated.
3. Dream-chaser, Haradrim, Ered Mithrin and Vengeance of Mordor: the same split.
4. ALeP's sets: both languages from ALeP's own cards.
5. The Nightmare decks, the standalone scenarios and the campaign cards.

Steps for a box, each by a fresh agent:

1. **Terms**: names, traits and sets of the box, added to `terms.json` before any line is written.
2. **Lines**: from the scan where one exists, else translated from the English ledger line and the terms.
3. **Judge**: a second agent reads each line against the English one and answers ok, wrong or unclear. It sees neither the writer's notes nor its reasons.
4. **Sentences**: the asks and the box's catalogue area.
5. **Fit**: the box's screens at the smallest phone, with its longest names.

Italian and Spanish run beside each other and share no file but the English source.

## 7. Rules

- Spanish: match each `rr`, `ltp`, `faq` and booklet span to its place in the Spanish PDFs, with exact quotes and column boxes as `data/rules/index.json` does. The Spanish FAQ is version 1.9 of February 2017, so newer rulings are translated and marked.
- Italian: translated from the English spans, with the terms of the printed cards. A printed Italian text replaces it if section 1 finds one.
- Order: keyword tips and the glossary's short terms first, since the table opens them; then the Rules Reference; then booklets; then rulings.
- The rule ids do not change. The Rules tab searches the shown language and English.
- The reader for booklets offers the Spanish PDF where Asmodee Spain has one. Their files are 18 to 60 MB, so it is a download the player asks for, or the import that exists today.

## 8. Upkeep

The plan changes these when the pilot is accepted:

- `docs/agents/agent-brief.md`, Scenario procedure: a Translate task after Words. A new scenario ships in English first and lists itself as not translated.
- `docs/brief.md`, Product, and `docs/architecture.md`, Menu words: what stays English.
- An erratum or a corrected sentence makes its translations stale. A stale line shows English until it is done again, and CI prints how many each language has.
- A way for players to report a wrong translation: the bug report link names the language and the card code.

## Adding a language

German, French, Portuguese or another language joins when it has a `GLOSSARY.md` from its printed edition, a `terms.json`, a grammar file with its tests, its letters in both faces (`scripts/checks/menu-glyphs.test.ts`) and the pilot of section 4 read by a native speaker. ALeP has German, French and Polish cards. The German wiki's pictures are pinned already.

## Order of work

| Step | Needs | What the player gets |
| --- | --- | --- |
| 1. Sources and pictures | nothing (decision 3 for the Spanish encounter pictures) | many more Italian and Spanish card pictures |
| 2. Store | nothing | nothing yet |
| 3. Names and text on the screens | 2, decisions 2 and 3 | translated names and text for the core set in the Cards tab |
| 5. Game sentences, English refactor | nothing; runs beside 1 to 3 | no change |
| 4. Pilot | 3, the core part of 5, decision 4 | the core scenarios with no English |
| 6. Boxes | 4, decision 1 | one box at a time |
| 7. Rules | 4 | translated tips and glossary, then the books |
| 8. Upkeep | 4 | new scenarios keep up |

Each step is one or more pull requests, and a release can ship between any two of them.

## Risks

- **Italian coverage.** Fewer than a third of the official cards have an Italian scan, so most Italian text is the project's own. The server is growing: sync it before each box.
- **Meaning.** A wrong translation makes the table look as if it broke a rule. The number, icon and name checks catch the mechanical slips; the judge step and the native readers are for the rest.
- **The refactor in section 5** touches almost every file of `src/play/words`. Do it in small areas and hold each to the equal dump, and avoid running it while a new scenario's Words task is open on the same box.
