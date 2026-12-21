# Plan: progression mode

Progression is how many players of the card game play it: every quest in the order it was released, with a deck built only from the player cards released up to that quest. The app has the manual parts of it: named collections and deck lists (`docs/brief.md`, Deckbuilding). This plan adds the part the app can do itself: a progression that knows the order, gives the cards of each step when the player reaches it, refuses a deck with a later card, and keeps which quests are won.

Not built. Sections 1 to 4 are run by `orchestrator` in order.

## Decisions

- **A progression holds the player to the cards of its time** (user decision, 2026-12-21). A game dealt from a progression refuses a deck that holds a hero or a card outside the step's pool, and the deck editor adds no such card to a deck of the progression's list. `docs/brief.md` (Decisions, Deckbuilding) says "Full official player pool from the first install" and "Owning a card is never required"; section 1 writes the progression into both as the one exception.
- **A quest is locked until the quest before it is won** (user decision, 2026-12-21). The order is one line of quests: the steps in release order, and inside a box its quests in their printed order. The progression deals only the first quest that is not won, and a quest already won, which the player can play again.
- **Both limits hold only inside a progression.** The Scenarios tab, the campaigns and every other deck list are as they are, so a player who starts no progression sees no change. A game counts for the place it was dealt from: a campaign's win does not complete a progression's step, and a progression's win writes no campaign log.

The rest are the agent's recommendations, which the user accepted on 2026-12-21.

- **One path first: the original release order.** The 2011 Core Set, then each product by its release date. The path is data, so a second path (the revised products' order) is a later row, not new code.
- **A step is one product.** It holds the product's scenarios and the packs of player cards that come with it. An Adventure Pack is one quest; a deluxe or saga box is three. The cards of a step are in the pool while the player plays that step's own quests.
- **The Saga Expansions are a choice at the start.** With them, The Hobbit and The Lord of the Rings boxes are steps at their release dates, and their player cards join the pool there. Without them, the progression has neither their steps nor their cards. The community plays it both ways (Sources).
- **Print-on-demand scenarios are optional steps** at their release dates. They give no player cards, and the player can skip one and return to it. No other step can be skipped.
- **A quest is won at Easy or Normal**, with one seat or two. Easy is the way past a quest the player cannot win, and the outcome of a loss says so. Nightmare is offered only on a quest already won, since the Nightmare decks came out years after their quests.
- **The steps are standalone games.** A campaign save is not part of a progression.
- **The pool of a progression is a computed collection.** It is never saved and the player cannot edit it: it is every pack of the steps up to the current one. A progression has a deck list of its own, which reads that collection.
- **Card text is the text the app has**, errata included. The mode sets which cards are in the pool, not which printing.
- **A progression can start at a later step**, chosen only when it is made ("I played some of these"). The earlier steps show as skipped, not as won. After the start, the only way forward is a win.
- **The words.** The mode is Progression, never "progress". Its units are quest and step, and its screen is Release order. Scenario, campaign path and campaign log stay the campaign's words.
- **Fan-made steps** come after the official ones and only while a fan-made set is on in a collection (`docs/brief.md`, Fan-made content).
- **Not in this plan:** a path of the revised products, feats for a progression, a progression at an online table, a campaign save inside a progression, and a count of owned copies (one Core Set against three).

## Sources

Researched on 2026-12-21. The community has no single rule set; these are the conventions the decisions follow.

- The card pool, errata from the newest FAQ, the sagas played apart, print-on-demand scenarios placed between products, Nightmare kept out: https://ffg-forum-archive.entropicdreams.com/topic/222467-the-lord-of-the-rings-the-card-game-progression-series-the-hive-tyrant/
- The saga packs follow no order against the cycles: https://ffg-forum-archive.entropicdreams.com/topic/94035-expansionadventure-pack-order
- A win gives the next pack's cards, "with or without the Saga expansions": https://visionofthepalantir.com/2020/11/08/lotr-lcg-challenges/

## 1. The path data

- `data/progression.json`, written by `pnpm data build`: one row for each path, with its steps in order. A step names its product, its release date, its scenario ids in their printed order, its pack codes, whether it is optional and whether it is a Saga Expansion. The dates and the order come from RingsDB's `available` and positions (`data/raw/ringsdb/packs.json`); the scenarios of a product come from `scripts/data/product-defs.ts`. A date a source has wrong is an override with its reason (`data/overrides.json`).
- The catalog database gets the path's tables (`pnpm assets catalog`), so the app reads steps as it reads campaigns.
- Tests hold: every playable official scenario (`src/campaign/playable.ts`) is in exactly one step; every pack of an official switch in `data/collection.json` is in at most one step, and the packs in none are named in a list with the reason (the 2019 Starter Decks and the revised reprints, which the original path does not hold); the steps are in date order; a step with no scenario does not exist.
- `docs/brief.md` gets a Progression section under Domain: the Decisions above as rules, with the path's source and the Sources above. Its Decisions row on the full player pool and its Deckbuilding sentence on owning a card name the progression as their exception.

Exit: `pnpm data check` is green, and `pnpm data query` lists the path's steps in order.

## 2. The progression, its gate and its judge

Pure code in `src/campaign/progression/`, no screen.

- **The saved row.** A settings row, key `progression`: each progression's id, name, path, whether it has the Saga Expansions, its start step, the steps skipped and its deck list's id. A backup and the online save carry it as they carry every settings row (`docs/architecture.md`, Persistence).
- **The run tag.** `RunSetup` (`src/campaign/run-facts/run-setup.ts`) gains an optional `progression`: the progression's id and the step, written when the game was dealt from a progression. An older run reads as before. The statistics row does not send it (`docs/architecture.md`, Statistics); `PRIVACY.md` names the new settings row that the online save stores.
- **The gate.** `deckInPool(heroes, cards, pool, packsOf)` returns the cards of a deck that no pack of the pool prints; a card printed in an early and a late pack is in the pool. The deal from a progression refuses a deck with any (`src/campaign/start.ts` and the standalone deal take the answer; the engine and `src/rules` do not change). The Burglar's Turn loot and every other card a deck brings from its side deck are held to the pool as well.
- **The judge.** `progressOf(progression, path, runs)` returns, for each step, its state (locked, open, won, skipped), and for each quest its win and whether it is locked: a quest is open when every quest before it that is not skipped is won. A win counts when the run has the tag, `result` won and a difficulty of Easy or Normal. The judge checks the run's `packs` against the pool again, so a run from an older build, a restored backup or an edited row cannot count a deck the gate would refuse. A run whose `packs` is null does not count. The current step is the first step that is not done and not skipped. Since the judge reads the run records, an Undo that takes a finished game back, a deleted run and a restored backup need no code of their own.
- **The pool.** `poolOf(path, step, sagas)` returns the pack codes; `collectionOf` (`src/screens/collection/collections.ts`) answers a progression's collection id with the packs that are not in it, so the deck editor's Not owned marks, the pool's My collection switch and the hero swap read it with no change.
- **The open game.** A progression's open game is its own: a game dealt from the Scenarios tab never replaces it, and the reverse. Read how `src/campaign/standalone.ts` and `src/screens/data/standalone-store.ts` keep an open standalone game first; if they keep one, the progression's game gets a key of its own.
- Tests build each moment from run rows, not from games (`.claude/rules/code-standards.md`, Test cost): a deck with a later card is refused and its run does not count, a card printed in an early and a late pack counts, a three-quest step is done on the third win, the second quest of a box is locked until the first is won, a tagged run of a locked quest does not count, a Nightmare win of a quest not won before does not count, a skipped optional step does not hold the next one, a progression without the sagas has neither their steps nor their packs, a progression that starts late has no win before its start.

Exit: the module's tests, `pnpm lint` and `pnpm typecheck` are green; no golden, fixture or `data/` file moves.

## 3. The screens

`designer` sets the look first; the words are keys in every language's catalogue (`docs/architecture.md`, Menu words). `docs/design-system.md` gets a Progression section under Screens, and its Campaigns, Briefing, Collection and Decks sections say what changes.

- **The entry.** A Progression tile, the first of New playthrough on the Campaigns tab: its name and one line, "Every quest in the order of its release, with the cards of its time". No panel and no dock entry.
- **Setup.** The tile pushes a setup screen, as a campaign's tile does. Three numbered lines give the rules: the order, the cards a product adds, a deck with a later card cannot be played. Two choices: With the Saga Expansions (on or off), and the first deck, one of the Core Set's four decks (`data/decks/prebuilt.json`) or Build my own. No name field: the first is Progression, the next Progression 2, and Rename is in the menu. A text button, I played some of these, opens the list of steps to choose the first one.
- **Begin.** It makes the progression and its deck list, copies the chosen deck into the list, and opens the briefing of the first quest with that deck chosen. With Build my own it opens the deck editor on a new deck of the list.
- **The hub.** A progression in play is a journey on the Campaigns tab, like a campaign's save: the block with Resume when it was played last, else a row of Other journeys. While the player has journeys of both kinds, each carries its kind over its name, Campaign or Progression, and Resume's spoken words name it.
- **Release order screen.** The steps as a list, a group for each cycle or box, FlashList rows, under one line: "A quest counts for the progression when you start it from this screen." A step row shows its product, its year, its quests with a mark for each win, and the count of new player cards. The current step is open and scrolled to; a later step is locked and shows only its name, and a later quest of the current step shows its name with a lock and "Opens after" the quest before it. A quest won only in a campaign or from the Scenarios tab says "Also won in" that place and "Not won here". A step's actions: Play on the one quest that is open and on a quest already won, New cards (the pool, filtered to the step's packs), Skip on an optional step. The screen's menu has Rename and Delete; Delete keeps the decks and the run records.
- **Briefing.** Play opens the scenario's ordinary briefing with only the progression's deck list, and its overline names the progression and the step. Nightmare shows only on a quest already won. A deck with a card outside the pool cannot be chosen: its row says "Cannot be played in the progression: N cards are from later packs" and offers Edit deck, and Begin is off until every seat has a deck of the pool. A briefing opened from the Scenarios tab is as it is today and writes no tag. The table's menu names the progression and the step.
- **Standalone outcome.** After a win: "Won for" the progression and its step, then the next quest of the step, or, when the step is done, the next step's name with its new cards. While the player also has a campaign that holds the quest, one line says that campaign does not change. After a loss on Normal: one line says that a win on Easy also counts.
- **Deck editor and pool.** In a deck of the progression's list, the adding picker and the hero swap list only the cards of the pool, with no switch to show the others. A card that is outside the pool (an imported deck, a pre-built deck, a deck moved into the list, a deck built for a later step and opened at an earlier one) stays in the deck, marked "Later pack", and the editor's note names the cards and offers Remove them. Save is never refused; the briefing is where the deck is refused.
- **Decks and Collection.** The progression's deck list has a mark and a line under its chips, "Only cards up to" the current step's product. A campaign's deck picker still offers its decks. The Collection chooser lists the progression's collection as locked, with "Follows the progression" in place of the switches.
- **Screen reader.** Each row and each mark has its words, and the steps read as a list (`docs/design-system.md`, Screen reader).

Exit: `pnpm browser shot` of the Campaigns tab with the tile and with journeys of both kinds, the setup screen, the Release order screen, a briefing and an outcome in a progression, the deck editor with a Later pack card, both themes, phone and expanded window; `ux` reports no block; `avoid-ai-writing` in detect mode on each new string.

## 4. The rest of the flow

- Several progressions: each is a journey on the hub, and the briefing names the one the game is for.
- A step whose scenario leaves `src/campaign/playable.ts` shows as Coming later and holds no later step.
- History rows of a tagged run show the progression's mark and name; the Profile needs no change.
- `guide/` gets a page that says what the mode is and how a win counts; the README's feature list names it.
- This plan is deleted, and its citations point to the section that section 1 adds to the brief.

Exit: the full `pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm data check` are green; `reviewer` and `ux` report no block.
