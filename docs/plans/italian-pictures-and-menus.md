# Plan: Italian card pictures and Italian menus

Two parts. Part A lets a player download Italian card pictures from the Italian community's own server and see them in place of the English ones. Part B translates the app's menus, settings and sheets into Italian and builds the words table any later language uses. Game sentences, card names, card text, rules and booklets stay in English (Not in this plan).

Sections 1 to 5 are Part A and sections 6 to 9 are Part B; `orchestrator` runs them in order. Part B does not wait for Part A's pictures to be uploaded.

## Decisions

- **Opt-in only** (user instruction, 2026-12-05). No build bundles an Italian picture, and no mode downloads one by itself: Download everything and Download as I play leave them out. A player who never asks sends no request to the Italian server.
- **The pictures stay on their owner's server** (owner's statement, 2026-12-07). The project hosts no copy: no bucket, no asset mirror, no Cloudflare route, no release artifact. Each device asks the owner's bucket directly. The owner accepts the traffic.
- **The bucket** is `https://il-signore-degli-anelli-lcg.s3.eu-north-1.amazonaws.com`. It refuses a listing. It answers CORS for `https://ringsplayer.app` and `app://middle-earth-player` and for no other origin (checked 2026-12-12).
- **The file rule** (owner's statement, 2026-12-09): `<folder>/<code>.jpg`, where the folder is the catalog code without its last three digits (`01/01001.jpg`, `900/900101.jpg`). A card with a side B is `<code>A.jpg` and `<code>B.jpg`; such a card has no `<code>.jpg`. Every file is a JPEG. The owner uploads one box at a time, so the list grows between releases.
- **The size** is the owner's choice: about 550 × 780 today, smaller than the bundled English pictures. The app draws what it gets.
- **A card the server lacks shows its English picture.** So do a card's scene (`<code>.scene`, art only) and a file that changed since the list was made, until the next list.
- **Downloaded means shown.** The Italian row on Storage is the only control: a held Italian picture is drawn in place of the English one, and Remove brings the English back. There is no separate switch.
- **The menu language is a setting** (Language, English or Italiano), apart from the pictures, which cost data. The default is English and the app does not guess it from the device.
- **The credit** names the owner as they ask (open for the user). It goes in `guide/attribution.md` and the About page.

## 1. The list of Italian pictures

- `pnpm data sync italian` (a new source in `scripts/data/sources/`, recorded in `data/sources.json`) builds each expected address from `data/cards` and the file rule, asks the bucket for each, and records the ones that answer: key (`<code>` or `<code>.B`), path on the bucket, size, SHA-256, width and height. It reads each body to hash it and keeps nothing: no file goes to `.cache/` or the mirror. A 403 or 404 is a card not uploaded yet. It writes `data/raw/italian/files.json`.
- `pnpm data build` writes the rows to `src/screens/images/language/it.ts` (generated, committed, data only, never a `require`). `pnpm data check` covers it.
- Tests: the file rule for a side-A-only card, a two-sided card and a six-digit code; the row shape; the build output against a small raw fixture. No test reaches the network.

## 2. Downloading on the phone and the desktop

The fan-made machine already downloads a list of rows (`docs/architecture.md`, Fan-made pictures on the phone and the desktop). The Italian pictures are one more group on it, `language:it`.

- **The group.** `images/language/session.ts` runs `images/fan-made/run.ts` over the rows, three at a time, with `passMissing`. A file that answers 403 or 404, or whose hash is not the row's (the owner replaced it), is passed over: the card keeps its English picture, and the run says once how many it passed. Nothing starts at launch; only Download does. A launch reads the folder and deletes a file the list no longer names.
- **The address.** `languageUrl(path)` in `images/language/files.ts` builds the one form: the bucket, a folder of digits, a file of digits with an optional `A` or `B`, `.jpg`. Nothing else.
- **The phone** keeps the files in `documents/pictures-it`, out of the device backup, through `folder-backend.native.ts`, checked against the row's SHA-256 before it is kept (`images/fan-made/keep.ts`). Native code does not apply CORS.
- **The desktop** fetches in the main process, as `desktop/fan-made.ts` does (no redirect, a size cap, a timeout, the type read from the bytes), into the profile's `pictures-it` folder, served at `app://middle-earth-player/pictures-it/<sha256>`. `desktop/policy.ts` permits exactly the address form above, and `desktop/policy.test.ts` holds it equal to `files.ts`. The main process does not apply CORS either, so the desktop does not depend on the bucket's `app://` rule.
- **Settings.** `settings-platform.ts` turns Storage on for the phone when the Italian list has rows (the commented `STORAGE` line). The Storage page gets the section Card pictures by language: English "Included", then the Italiano row (`settings/storage-row.tsx`: Download, Pause, Resume, Remove, its size, "N of M pictures" and the failure line).

## 3. Downloading in the web app

- The Storage page's commented section (`settings/web/storage-page.tsx`) becomes real, with the same rows as section 2. `startGroup("language:it")` queues the whole list; no mode adds it to a queue.
- The runner (`images/web/runner.ts`) fetches the owner's address in CORS mode. Under the site's `require-corp` a CORS answer is allowed. The CSP's `connect-src` names the bucket's host (`SITE_HEADERS`, `scripts/webapp/site.ts`); `img-src` does not change.
- A fetched picture is kept in `mep-files` under a path of the site's own, `/pictures-it/<sha256>`, and the service worker answers that path from the cache only, never from the network (a new folder in `kinds.ts`). So every screen draws a picture of its own origin, and an Italian picture shows offline.
- Remove deletes the group's files, as for a campaign (`web/remove.ts`).
- `pnpm webapp smoke` gets a check over a stand-in for the bucket: Download, an offline reload that still shows an Italian picture, Remove back to English, and a refused file that leaves the English picture.

## 4. Showing an Italian picture

- One lookup, `pictureFor(key)` in `src/screens/images/`, decides for every reader: a held Italian picture for the key, else what the reader does now (the scan map, the official and fan-made downloads, then the card's text). Every reader of the scan map or the image store goes through it: the table (`table-pictures.ts`, `table/card-lookups.ts`), the preview, the Card screen, the lists, `CardThumb`, `useCardPreview`. A grep for `scanAssets(` and `cachedImage(` outside the lookup finds none (a test holds it).
- `<code>.scene` never takes the Italian picture. `hasSideB` counts a held Italian `<code>.B`.
- A held picture is published under `it:<key>` (`publishCachedImage`), so the English entry stays and Remove only withdraws the Italian one.
- The table decodes an Italian picture like any other (`docs/design-system-table.md`, Pictures on the table). Its smaller size raises no copy limit.
- Tests: the lookup's order; a two-sided card with only side A held in Italian; Remove back to English; the scene stays English.

## 5. Docs, privacy and credit

- `docs/brief.md`, Card images: the Italian pictures, opt-in, from the owner's server, with this plan's decisions as they stand once built.
- `docs/architecture.md`: a section for the language pictures beside Fan-made pictures on the phone and the desktop, and the web runner's new folder under Web app.
- `docs/design-system.md`, Pictures on this device: the Card pictures by language section and its words.
- `PRIVACY.md`: once a player taps Download under Italiano, the device asks `il-signore-degli-anelli-lcg.s3.eu-north-1.amazonaws.com` for each picture, with nothing of the player's in the request. The server's owner and Amazon see the IP address.
- `guide/attribution.md` and About: the owner's credit.

## 6. The words table

- `src/ui/words/`: `en.ts` holds every menu string under a key, written as today's English; `it.ts` is typed `Record<WordKey, string | WordFn>` from it, so a missing or extra key fails `pnpm typecheck`. A sentence with a value is a function (`(count: number) => string`), never a concatenation at the call site; `plural(count, one, other)` is the one plural helper (Italian and English both have one and other).
- `useWords()` returns the table for the Language setting through a narrow selector (`.claude/rules/code-standards.md`, The React Compiler). Code outside a render (an announcement, a sheet built in a handler) reads `wordsNow()` at the moment it speaks, never at import time. Module-level constants such as `ASK_TITLE` become keys.
- The Language setting: a row in Settings, Appearance (`settings-catalog.ts`), `Segmented` English · Italiano, each language named in itself. It is stored with the table settings (`src/ui/table-settings.ts`) and changes the menus at once, with no restart. The settings search finds it by "language" and "lingua".
- Tests: every key has a non-empty Italian entry; the functions agree on their parameters; a key no file uses fails as stale.

## 7. Moving the strings, area by area

Each area is one task and one commit: its strings move to keys, Italian is written for each, and `pnpm browser shot` of its screens in Italian is read at the smallest phone width and at Extra large text. The areas, in order:

1. Settings (`src/play/chrome/settings-words.ts`, the category pages, the search, the quick presets) and Storage.
2. The first-launch sheets, the update ribbon, the error and browser screens.
3. Home, the Scenarios and Campaigns tabs, the campaign hub and setup.
4. The briefing, the campaign log and the Resolution screens' fixed words.
5. The deck editor, the Collection, the pool and the RingsDB import.
6. The table's chrome: the menus, the panels' headings, the buttons, the dock's fixed labels. The words the engine builds stay English (Not in this plan).
7. Accessibility labels and hints of every area above, and `announce` lines.

Words that hold a card, scenario or campaign name keep the English name inside the Italian sentence.

## 8. Keeping new menu words translated

- A test reads the files of every moved area and fails on an English literal in a label, title, hint, placeholder or JSX text (an allow list names the few that are not words: keys, codes, symbols).
- `docs/architecture.md` (Screens) says where menu words live and that a new string is a key with both languages. One line in `.claude/rules/code-standards.md` points there, within its budget.
- The scenario procedure is unchanged: asks and game sentences are game words, not menu words.

## 9. Fit and type

- Italian runs about a quarter longer than English. Each area's shots check that no button, `Segmented` or tab label is cut; a label that does not fit is reworded, never shrunk below the type scale (`docs/design-system.md`).
- The faces carry à, è, é, ì, ò and ù; a test renders each in every face the menus use.

## Not in this plan

- The game's sentences (`src/play/words`, the per-scenario asks), card names, card text drawn for a card with no picture, scenario and campaign names, the rules reference, the glossary and the booklets. Each needs a source this repository does not have (Italian card names, the Italian booklets) and its own plan.
- Any other language. Part B's table takes one by adding a file; its pictures would be another group like `language:it`.

## Open for the user

- **Who reviews the Italian.** The agent writes it; a native speaker reads each area's shots before its section is closed.
- **The credit's wording**, from the owner.
