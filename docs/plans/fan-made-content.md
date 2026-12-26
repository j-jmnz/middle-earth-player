# Plan: fan-made content, A Long-extended Party first

The official campaigns and cycles are built. This plan adds the fan-made scenarios and cards of A Long-extended Party (ALeP) through the same sources, build, ledger and scenario procedure as an official cycle. The rules for fan-made content are in `docs/brief.md` (Fan-made content); this plan is the work that makes them real. The order of the sets is in `guide/roadmap.md`.

Sections 1 to 6 are run by `orchestrator` in order. Section 7 is one cycle run each, by `docs/agents/cycle-procedure.md`.

## Decisions

- **ALeP gave permission for this app** (user statement, 2026-12-06). The credits link its site and its support page, https://alongextendedparty.com/support-us/. The app adds ALeP's sets and its pictures download from a Cloudflare bucket of their own.
- **Assets come from alongextendedparty.com** (user instruction, 2026-12-02): the card pictures, the rules PDFs and the errata page. The other sources give candidate text and load lists only.
- **The screens keep official and fan-made content apart** (user instruction, 2026-12-02), and **a player chooses which pictures download: official, fan-made or both** (user instruction, 2026-12-02), on the Storage page of Settings.
- The rest are the agent's recommendations of 2026-12-02, which the user asked for in place of answers:
  - **Set version.** The date of the Drive listing, with each picture's sha256 pin.
  - **Build path.** `load: "dragncards"`, from the DragnCards plugin's `alep` branch.
  - **Origin on a card and a scenario.** The publisher id (`alep`); the name comes from `FAN_MADE_PUBLISHERS`.
  - **ALeP's standalone "The Hobbit".** Its scenario id is `alep-the-hobbit`; the official cycle keeps `the-hobbit`.
  - **Scope.** The Mirror of Galadriel Set 2 joins the roadmap. The First Age sets in Hall of Beorn's export are another publisher's, with no permission on record, and are dropped.
  - **The switch.** Official and Fan-made, on Scenarios, Campaigns and Collection. Campaigns shows it only when a fan-made campaign exists.
  - **Fan-made player cards** are off in the Collection until the player turns them on.
  - **Pictures.** Only a full build bundles the fan-made pictures (user instruction, 2026-12-26); in every other build they download. "Fan-made only" still downloads the official cards a fan-made scenario or a kept deck uses. The Collection plays no part in the downloads: a fan-made set that is off there still downloads, on every platform (user instructions, 2026-12-08, 2026-12-14).
  - **Campaign Mode.** Oaths of the Rohirrim has none: its rules sheet prints no campaign rules, so the cycle is `kind: "cycle"`, played from the Scenarios tab.
  - **Donations.** The project's own links stay. The README and the About page say that fan-made content is free and that no donation pays for it. The credit links ALeP's support page for players who want to support the fan-made content (user instruction, 2026-12-06).

## Sources

What each source holds was checked online on 2026-12-02.

| Need | Source |
| --- | --- |
| Card pictures: the printed text of each card | ALeP's Individual Images folder on Google Drive, linked from its Printing Guides and Downloads page. A file name holds the card's UUID; `-2` is side B. `listDriveTree` (`scripts/data/sources/jvzijp.ts`) lists it. |
| Rules sheets | ALeP's Card-size Rules PDFs folder: one PDF for each product and language. |
| Errata and rulings | `alongextendedparty.com/alep-errata-faq/`. |
| Typed card rows and the normal and easy load lists | The DragnCards plugin, branch `alep`: one table for each set with the columns of `cardDb.tsv`, and a load list for each scenario. |
| Counts for each difficulty, the quest cards, the encounter sets | Hall of Beorn's scenario export, which holds ALeP's scenarios. Its three bulk card exports hold no ALeP card. |
| Player cards | RingsDB's `ALeP - ` packs. |

The card's UUID joins them: the Drive file name, DragnCards' `databaseId` and RingsDB's `octgnid`.

Not in a source: Hall of Beorn has neither The Mirror of Galadriel nor The Brandywine Pursuit, and DragnCards has no easy list for The Shire's Reckoning. Those scenarios take their counts from the DragnCards list and the printed Setup, with an override that says so.

## 1. Sources and origin

- An `alep` source adapter: the Drive listing, the pictures pinned by sha256 under their own source id (as the `nightmare` source does), the English rules PDFs, and the errata page. `SOURCE_PUBLISHERS` names it, so `data/sources.json` records its origin, publisher and licence.
- The DragnCards adapter also pins the `alep` branch. The RingsDB adapter takes the ALeP packs this plan names instead of skipping every one. The Hall of Beorn adapter needs no change: it fetches a scenario once its product is in `CAMPAIGNS`.
- The ledger and `pnpm data ledger-seed` accept a scan pin from the `alep` source. The rule-span id pattern (`scripts/data/rules/spans.ts`) accepts `alep.*` and `alep.errata.*`, and the rules build reads the publisher's PDFs from a record that has an origin.
- The build writes `origin` on each fan-made card, scenario and campaign, and the catalog database gets an origin column for packs, cards and campaigns.
- The tests that hold "no fan-made content" change to hold the rule instead: a fan-made card, scenario and source each name a declared publisher, and no official one carries an origin (`src/catalog/origin.test.ts`, `scripts/data/sources/origins.test.ts`, `scripts/build/catalog-exit.test.ts`, the `fanMade` list of `scripts/data/campaigns.test.ts`).

Exit: `pnpm data sync alep` pins the pictures and PDFs; `pnpm data check` and the full suite are green with no ALeP card built yet.

## 2. Children of Eorl data

The first box, as the data step of `docs/agents/cycle-procedure.md` (Data, once for the cycle).

- Products and a cycle entry for Oaths of the Rohirrim in `scripts/data/product-defs.ts` and `scripts/data/cycle-defs.ts`, with a publisher on the product. The build throws unless every scenario Hall of Beorn lists under a product is built, so the box's three scenarios land together.
- Encounter and quest card rows come from the DragnCards `alep` tables, since Hall of Beorn's bulk exports have none. Each product gets a code prefix in `overrides.productCodes`: a card with no code is dropped without a message today, and the build must fail on it for a fan-made product.
- A Setup reader for the cycle, and an encounter-set reader for ALeP's rules-sheet wording.
- The rules sheet as `alep.*` spans, the errata as `alep.errata.<code>` spans (`scripts/data/errata.test.ts`), and the FAQ's answers as `alep.faq-<card code>` spans.
- `pnpm data ledger-seed <scenario-id> --publisher alep --version <date>` for each scenario and for the box's player cards, then every line read against its picture.
- No Nightmare deck names a fan-made scenario, so none gets a Nightmare block.

Exit: the three scenarios are in `data/scenarios` with their cross-checks green, and every ledger line has `readBy`.

Built: for the box and for the six Adventure Packs, the data, the hand-read rules sheets, errata and FAQ answers, and the ledger of all sides (`docs/scenarios/oaths-of-the-rohirrim.md`, Readings). The Easy counts are a recommendation.

## 3. Vocabulary

Each is added where the first set that prints it is built, by the recipe the racing mark and Pillage used (schema, parser or ledger field, `printedFromCard`, a family runner, a catalog version).

- Built (Children of Eorl): Devoted, Looter X and Vast (`src/rules/families/eorl/`; `docs/scenarios/oaths-of-the-rohirrim.md`, Vocabulary). The Archery X, Guarded and Time 3 forms are official tokens the records value.
- Built (the Adventure Packs): the keywords Steeds (Fire on the Eastemnet) and Frostbite (The Gap of Rohan) and the card type Cave (The Glittering Caves), each in the engine half of its scenario (`docs/scenarios/oaths-of-the-rohirrim.md`, Vocabulary).
- Built (the standalone scenarios): the card type Region (The Nine are Abroad) in the `alep-standalone` family (`docs/scenarios/alep-standalone-scenarios.md`, Where the vocabulary is built). Player Objective is built (`player-objective`, the `player-objectives` family; `docs/scenarios/alep-player-cards.md`, Card types).

A keyword or type that only a fan-made set prints never changes how an official card plays (`docs/brief.md`, Fan-made content).

## 4. Screens

Built. `fanMadeShown()` (`src/screens/data/fan-made.ts`) is true in the web app and, in the phone and the desktop app, in a build that lists fan-made pictures to download (5.3); with none, a build stays on official content with no Source control. `docs/design-system.md` (Fan-made content and each screen's section) says what the player sees; `docs/architecture.md` (Screens, Persistence) says what the code reads and keeps.

- **Scenarios and Campaigns tabs.** An Official and Fan-made control, shown while a fan-made box (Campaigns: a fan-made campaign) exists. The Fan-made side of Campaigns lists each publisher under a panel, then its campaigns. On Scenarios it is one fold for each source, with the source's boxes and its own Coming later inside (`docs/design-system.md`, Scenarios).
- **Briefing.** The mark, the publisher with the set version and a Rules sheet button. The link is the publisher's downloads page (`rulesUrl` in `src/catalog/publishers.ts`), since the sheets are Drive files with no stable address.
- **Cards tab and the pool.** A Source filter (Official, Fan-made, Both) in the filter sheet and the mark on a fan-made card. The Cards tab and the deck builder open on Both once a set is on; the builder lists no card of a set that is off, and its Fan-made source with every set off lists none and links to the Collection. The Encounter cards view lists each fan-made set as a product of its own after the official ones.
- **Card screen.** The mark, the publisher with the set and version, and the line on rulings.
- **Collection.** The same control. Fan-made sets are listed by publisher, each naming its box, and start off. The save keeps the packs switched on (`fanMadeOn`), where it keeps the official packs switched off; `publishersOn` reads it, and the Collection's pointer to Storage reads it; a download needs no set on.
- **Decks.** Official only and With fan-made filters (shown while a deck in the list holds a fan-made card, after the sphere chips), a note on a deck that counts its fan-made cards and names the publisher, and the mark on History rows. The deck editor keeps a fan-made card in its type section with the mark, so the headings and jump chips count it. Deck import reads the official pool only: a fan-made code in an import is dropped as an unknown card.
- **Registries.** The campaign registry lists both sides; the effects and ledger registries get their entries as each set is built.

Exit: `pnpm browser shot` of each screen with the Children of Eorl data, both themes; `ux` reports no block.

## 5. Storage

The Storage page of Settings and the first-launch question (`docs/design-system.md`, Pictures on this device) gain the choice of which pictures download (plan accepted by the user, 2026-12-06). No client but a full build bundles a fan-made picture. Nothing fan-made downloads until the player chooses Both or Fan-made; after that the download mode (As I play, Everything now, Only when I ask) applies to fan-made pictures as to official ones.

### 5.1 The setting and the page, web app

- A setting, Which pictures: Official, Both, Fan-made, in the `pictures` settings row. Official is the default. The first-launch sheet asks it above how pictures come.
- The Storage page splits its campaign rows into an Official group and a Fan-made group by publisher, each with its size and its own Remove all.
- The download plan (`src/screens/images/web/`) reads each picture's origin, not the Collection: Fan-made still keeps the official cards a fan-made scenario or a kept deck uses, Download everything follows the setting, and a Download of a fan-made campaign under Official turns the setting to Both.
- While the build lists no fan-made picture, the page and the sheet show no new control. The tests use a fixture with an origin.

Exit: `pnpm browser shot` of the Storage page and the sheet with a fixture fan-made group, both themes; `ux` reports no block.

### 5.2 The pack and the hosting

- The pack (`scripts/build/pack-scans.ts`) writes each picture's origin in the web app's list of files and packs no picture of a card with an origin; only `pnpm assets full` adds them, for a full build. Tests hold both.
- Fan-made pictures live in their own Cloudflare R2 buckets (`ringsplayer-fan-made`, `ringsplayer-fan-made-test`), apart from the site's static files, the big-files buckets and the asset mirror, so a publisher's change or a withdrawn permission needs no release. The Worker (`webapp/worker.ts`) answers them on the site's own address by sha256, as it answers the big files. A named command fills the bucket from the pinned files; the asset mirror keeps skipping them.
- `PRIVACY.md` says the site also serves fan-made pictures.

Exit: the web app smoke downloads and removes one fixture fan-made group; a build holds no fan-made picture.

### 5.3 The phone and the desktop

Built (`docs/architecture.md`, Fan-made pictures on the phone and the desktop; `docs/design-system.md`, Pictures on this device). Both apps show fan-made content, keep every official picture bundled and download fan-made pictures only: a queue the player starts on a Storage page that lists the Fan-made group by publisher, and one permitted request, `https://ringsplayer.app/fan-made/<sha256>`, which `PRIVACY.md` names.

## 6. Credits and procedure docs

- Built: the About page's credits split into Official content and Fan-made content, with ALeP's name, the permission, ALeP website and Support ALeP, whose links come from `src/catalog/publishers.ts`. The same credit is in `guide/attribution.md`, `THIRD_PARTY_NOTICES.md` and the README, with the donation sentence of the Decisions. The desktop shell opens the two links (`desktop/policy.ts`, `PUBLISHER_PAGES`). ALeP's logo is never used.
- Built: `docs/agents/agent-brief.md` (Scenario procedure) and `docs/agents/cycle-procedure.md` name the publisher's spans and rulings beside `faq.*` for a fan-made scenario, and say that `pnpm effects draft` has DragnCards' hints only where the `alep` branch has them.
- Built: `guide/roadmap.md` lists The Mirror of Galadriel Set 2.

## 7. The sets

Each is one run of `docs/agents/cycle-procedure.md`, scenario by scenario through `docs/agents/agent-brief.md` (Scenario procedure), in the roadmap's order: the standalone scenarios, then Fell Summer as ALeP releases it. Oaths of the Rohirrim (Children of Eorl, then its six Adventure Packs) is the first run and is done. A set's player cards are automated with the set, since every deck-legal card has effect records.

Built: Oaths of the Rohirrim, all nine scenarios and the player cards of the box and of each Adventure Pack (`src/campaign/playable.ts`; readings in `docs/scenarios/oaths-of-the-rohirrim/`), with the cycle's close (soak, coverage checks, audit sample). The player cards of the later packs (The Shire's Reckoning, The Hobbit, Strange News in Bree, Fangs in the Dark, The Mirror of Galadriel, The Brandywine Pursuit) and The Last Alliance are built: data, printed-text ledger and effect records (`docs/scenarios/alep-player-cards.md`). The Scouring of the Shire, The Nine are Abroad and The Siege of Erebor are built and playable, with the cycle's close, and The Hobbit and The Mirror of Galadriel are built and playable (`docs/scenarios/alep-standalone-scenarios.md`). The six Fell Summer scenarios ALeP has released are built and playable (`docs/scenarios/fell-summer.md`). `guide/roadmap.md` lists what is still to come.

## Open for the user

- The order: `pnpm webapp fan-made push --target production` first, then a release. The release's pack reads the production bucket and fails when it lacks a pinned fan-made file (it leaves the file out with a warning only when it can ask the site alone), so a release cut before the push does not pass the `assets` job. The first `pnpm webapp fan-made push` is also due before the first deploy of a build that lists a fan-made picture. The two fan-made buckets exist (user, 2026-12-06). Until then a deploy carries no `FAN_MADE` binding; the deploy script stops with a message when it lists one and the push has not run.
