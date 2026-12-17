# Plan: Spanish and German card pictures

A player can download Spanish or German card pictures and see them in place of the English ones, as an Italian player can (`docs/architecture.md`, Italian pictures on every platform). Unlike the Italian pictures, the project keeps its own copy of every file and serves it from `https://ringsplayer.app` (user instruction, 2026-12-17). Card names and card text stay English; the menus are already translated (`docs/architecture.md`, Menu words).

## Decisions

- **Our own copy** (user instruction, 2026-12-17). Each picture is pinned by SHA-256 like any other source file, held in the asset mirror, and served from a bucket of the project's. A device asks only `ringsplayer.app`, never the community site, so a site that goes offline or changes a file does not break a download.
- **Opt-in**, as for Italian. No build bundles a Spanish or German picture, no first-launch question offers one, and only Download on Settings, Storage, Card pictures by language starts a request.
- **Permission before anything is served.** The sources are community sites that state no licence. The adapters, the list and the app are built and tested on a stand-in. No Spanish or German picture is pushed to a served bucket until the site owner's written permission is recorded in `docs/brief.md` (Card images), as the Italian owner's statement is. Each source has a credit line in the app.
- **Official cards only.** Fan-made cards (ALeP) keep the fan-made pictures, as they do for Italian.
- **A missing card keeps its English picture.** Every scene (`<code>.scene`) stays English.

## The sources

Researched 2026-12-17.

- **Spanish: Susurros del Bosque Viejo** (`https://susurrosdelbosqueviejo.com`, contact susurrosdelbosqueviejo@gmail.com). The file rule is `/images/cartas/<code>.png`, and `<code>` is the RingsDB code, so no map is needed. It has the player cards only (about 955; an encounter code answers 404). The official cards are scans of the Spanish printing at 336 × 480, about 390 KB each, smaller than the English pictures.
- **German: HdR-LCG Wiki on Fandom** (`https://hdr-lcg.fandom.com/de/`). About 260 player card pages and 280 encounter card pages, mostly the Core Set and the first cycles (2011 to 2013). Each card page's `Infobox_Karte` names the product (`enthalten_in`), the number (`karten-nummer`) and the German file (the gallery line labelled "Deutsche Karte"). The files are photos of the printed card, about 2188 × 3097, served as WebP under a `.jpg` name, so the adapter sniffs the bytes. The web pages answer automated requests with a Cloudflare check; the MediaWiki API (`/de/api.php`: `parse` for the wikitext, `imageinfo` for the file address) answers. The wiki's text is CC-BY-SA; the scans are FFG's art, which that licence does not cover.

## 1. The sync

- `scripts/data/sources/spanish.ts` and `german.ts`, run only when named (`pnpm data sync spanish`, `pnpm data sync german`), as `italian` is. Each writes `data/raw/<language>/files.json` (code, side, source URL, SHA-256, size, pixels) and keeps the files in `.cache/pictures-<language>`, pinned in `data/sources.json`.
- The German adapter lists the card pages through the API (`Kategorie:Spielerkarte`, `Kategorie:Begegnungskarte`), reads each infobox and maps the German product name to our pack with a table in the adapter (`Grundspiel` to the Core Set, `Der Kampf am Carrock` to Conflict at the Carrock, and so on). A page it cannot map is listed in the sync's summary, never guessed. A card with two printings (the Core Set and its Revised printing) takes the code the page's product names.
- Fixture tests for each adapter: the file rule, the infobox parse, the pack map, a 404, a WebP named `.jpg`.
- `pnpm data mirror push spanish german` puts the originals in the asset mirror. The mirror's rule that a source with an origin is skipped does not apply: these are official cards.

## 2. The prepared files

- `pnpm assets scans` with `PACK_LANGUAGE=1` (a release only, as `PACK_FAN_MADE=1`) scales each original to the English pictures' size and format (at most 1200 px on the long side) and writes `src/screens/images/language/es.ts` and `de.ts`: key, SHA-256 of the prepared file, size, pixels. A plain pack writes empty lists, and the committed lists are empty.
- A German photo is not straightened or cut. If the shots show crooked or uneven edges on many cards, a cut step is a separate change.

## 3. Storage and serving

- Two new private R2 buckets, `ringsplayer-language` and `ringsplayer-language-test`, hold the prepared files by SHA-256. They are separate from the fan-made buckets so that one language's files can be removed alone if its owner asks.
- The Worker answers `/pictures/<language>/<sha256>` from the bucket (`webapp/language.ts`), for `es` and `de` only. `pnpm webapp language push --target test|production` uploads what the bucket lacks. `pnpm webapp deploy` binds the bucket only when the build lists a language file, as it does for `FAN_MADE`.
- `docs/releasing.md` (Web app) gains the two buckets in the owner's setup list.

## 4. The app

- The language queue (`src/screens/images/language/`) takes a list per language. Each language names where its files come from: the owner's bucket for `it` (unchanged), the site for `es` and `de`. Groups are `language:es` and `language:de`; the folders are `pictures-es` and `pictures-de` on the phone and the desktop, and the same folders in `mep-files` on the web app.
- The one new request is `https://ringsplayer.app/pictures/<language>/<sha256>`. `desktop/policy.ts` permits exactly that form, and `desktop/policy.test.ts` holds it equal to the phone's. The web app's request is to its own origin, so the CSP does not change.
- Settings, Storage, Card pictures by language gains the rows Español and Deutsch, each with Download, Pause, Resume, Remove, its size, how many cards it covers and its credit line. A held picture is drawn in place of the English one everywhere, as for Italian.
- `PRIVACY.md` names the new request.

## 5. Checks

- The adapter, list, address and policy tests; the session tests with a Spanish and a German list.
- The web app smoke runs a Spanish download over a stand-in bucket (`webapp-smoke-italian.ts` is the model), and the desktop smoke's expected preload keys stay right.
- Shots of the Storage page (phone and web, 320 px) and of a card in Spanish and in German, on the table and in the card screen, shared with the user.

## Docs to change with the work

`docs/brief.md` (Card images), `docs/architecture.md` (the Italian section becomes one section for the languages), `docs/design-system.md` (Pictures on this device), `docs/releasing.md` (Web app), `docs/development.md` (Fan-made pictures in a build, for `PACK_LANGUAGE`), `PRIVACY.md`.

## Open for the user

- **Permission.** A written yes from Susurros del Bosque Viejo, and from the HdR-LCG Wiki's admins for the German scans, and the credit line each one wants.
- **The Spanish picture size.** 336 × 480 looks soft beside the English pictures on a large screen. Ask Susurros for larger files, or accept them.
- **German coverage.** The wiki covers mostly the first cycles. A German player sees English pictures for most later cards.
