# Plan: progression mode

Progression is how many players of the card game play it: every quest in the order it was released, with a deck built only from the player cards released up to that quest. The app has the manual parts of it: named collections and deck lists (`docs/brief.md`, Deckbuilding). This plan adds the part the app can do itself: a progression that knows the order, gives the cards of each step when the player reaches it, and keeps which quests are won.

Not built. Sections 1 to 4 are run by `orchestrator` in order.

## Decisions

- **A progression holds the player to the cards of its time** (user decision, 2026-12-21). A game dealt from a progression refuses a deck that holds a hero or a card outside the step's pool, and the deck editor adds no such card to a deck of the progression's list. The limit holds only inside a progression: the Scenarios tab, the campaigns and every other deck list are as they are, so a player who starts no progression sees no change. `docs/brief.md` (Decisions, Deckbuilding) says "Full official player pool from the first install" and "Owning a card is never required"; section 1 writes the progression into both as the one exception.
- **A quest is locked until the quest before it is won** (user decision, 2026-12-21). The order is one line of quests: the steps in release order, and inside a box its quests in their printed order. The progression deals only the first quest that is not won, and a quest already won, which the player can play again. The lock holds only inside a progression: the Scenarios tab deals any quest, and that game does not count.
- The rest are the agent's recommendations of 2026-12-21. The points the user must confirm are under Open for the user.
- **One path first: the original release order.** The 2011 Core Set, then each product by its release date: the cycles' deluxe expansions and Adventure Packs, with the Hobbit and Lord of the Rings Saga Expansions and the print-on-demand scenarios between them where their dates fall. The path is data, so a second path (the revised products' order) is a later row, not new code.
- **A step is one product.** It holds the product's scenarios and the packs of player cards that come with it. An Adventure Pack is one quest; a deluxe or saga box is three, won in their printed order. The cards of a step are in the pool while the player plays that step's own quests.
- **A step is done when each of its quests is won once**, at any difficulty, with one seat or two. The step's row keeps the difficulty and the seats of the win.
- **Print-on-demand scenarios are optional steps.** They give no player cards. The player can skip one and return to it.
- **The steps are standalone games.** A campaign save is not part of a progression in the first build.
- **The pool of a progression is a computed collection.** It is never saved and the player cannot edit it: it is every pack of the steps up to the current one. A progression has a deck list of its own, which reads that collection.
- **Card text is the text the app has**, errata included. The mode sets which cards are in the pool, not which printing.
- **A progression can start at a later step** ("I played to here"). The earlier steps show as skipped, not as won.
- **Fan-made steps** come after the official ones and only while a fan-made set is on in a collection (`docs/brief.md`, Fan-made content).
- **Not in this plan:** a Nightmare path, feats for a progression, a progression at an online table, and a count of owned copies (one Core Set against three).

## 1. The path data

- `data/progression.json`, written by `pnpm data build`: one row for each path, with its steps in order. A step names its product, its release date, its scenario ids, its pack codes and whether it is optional. The dates and the order come from RingsDB's `available` and positions (`data/raw/ringsdb/packs.json`); the scenarios of a product come from `scripts/data/product-defs.ts`. A date a source has wrong is an override with its reason (`data/overrides.json`).
- The catalog database gets the path's tables (`pnpm assets catalog`), so the app reads steps as it reads campaigns.
- Tests hold: every playable official scenario (`src/campaign/playable.ts`) is in exactly one step; every pack of an official switch in `data/collection.json` is in at most one step, and the packs in none are named in a list with the reason (the 2019 Starter Decks and the revised reprints, which the original path does not hold); the steps are in date order; a step with no scenario does not exist.
- `docs/brief.md` gets a Progression section under Domain: the Decisions above as rules, with the path's source. Its Decisions row on the full player pool and its Deckbuilding sentence on owning a card name the progression as their exception.

Exit: `pnpm data check` is green, and `pnpm data query` lists the path's steps in order.

## 2. The progression and its judge

Pure code in `src/campaign/progression/`, no screen.

- **The saved row.** A settings row, key `progression`: each progression's id, name, path, start step, the steps skipped and its deck list's id. A backup and the online save carry it as they carry every settings row (`docs/architecture.md`, Persistence).
- **The run tag.** `RunSetup` (`src/campaign/run-facts/run-setup.ts`) gains an optional `progression`: the progression's id and the step, written when the game was dealt from a progression. An older run reads as before. The statistics row does not send it (`docs/architecture.md`, Statistics); `PRIVACY.md` names the new settings row that the online save stores.
- **The gate.** `deckInPool(heroes, cards, pool, packsOf)` returns the cards of a deck that no pack of the pool prints; a card printed in an early and a late pack is in the pool. The deal from a progression refuses a deck with any (`src/campaign/start.ts` and the standalone deal take the answer; the engine and `src/rules` do not change). The Burglar's Turn loot and every other card a deck brings from its side deck are held to the pool as well.
- **The judge.** `progressOf(progression, path, runs)` returns, for each step, its state (locked, open, won, skipped), and for each quest its win and whether it is locked: a quest is open when every quest before it that is not skipped is won. A win counts when the run has the tag and `result` won. The judge checks the run's `packs` against the pool again, so a run from an older build, a restored backup or an edited row cannot count a deck the gate would refuse. A run whose `packs` is null does not count. The current step is the first step that is not done and not skipped. Since the judge reads the run records, an Undo that takes a finished game back, a deleted run and a restored backup need no code of their own.
- **The pool.** `poolOf(path, step)` returns the pack codes; `collectionOf` (`src/screens/collection/collections.ts`) answers a progression's collection id with the packs that are not in it, so the deck editor's Not owned marks, the pool's My collection switch and the hero swap read it with no change.
- Tests build each moment from run rows, not from games (`.claude/rules/code-standards.md`, Test cost): a deck with a later card is refused and its run does not count, a card printed in an early and a late pack counts, a three-quest step is done on the third win, the second quest of a box is locked until the first is won, a tagged run of a locked quest does not count, a skipped optional step does not hold the next one, a progression that starts late has no win before its start.

Exit: the module's tests, `pnpm lint` and `pnpm typecheck` are green; no golden, fixture or `data/` file moves.

## 3. The screens

`designer` sets the look first; the words are keys in every language's catalogue (`docs/architecture.md`, Menu words). `docs/design-system.md` gets a Progression section under Screens, and its Campaigns, Briefing, Collection and Decks sections say what changes.

- **Campaigns tab.** A Progression panel above the campaign list. With no progression it says what the mode is in one line and offers Start. With one it shows the current step, the count of steps done and Continue.
- **Start.** A sheet: the name, and the first step (the 2011 Core Set, or a later step the player picks). It makes the progression and its deck list.
- **Progression screen.** The path as a list, a group for each cycle or box, FlashList rows. A step row shows its product, its year, its quests with a mark for each win, and the count of new player cards. The current step is open and scrolled to; a later step is locked and shows only its name, and a later quest of the current step shows its name with a lock. A step's actions: Play on the one quest that is open and on a quest already won, New cards (the pool, filtered to the step's packs), Skip on an optional step. The screen's menu has Rename and Delete; Delete keeps the decks and the run records.
- **Briefing.** Play opens the scenario's ordinary briefing with only the progression's deck list. A deck with a card outside the pool cannot be chosen: its row says "Cannot be played in the progression: N cards are from later packs" and offers Edit deck, and Begin is off until every seat has a deck of the pool. A briefing opened from the Scenarios tab is as it is today and writes no tag.
- **Standalone outcome.** After a win: the step's state, and, when the step is done, the next step's name with its new cards and Continue to it.
- **Deck editor and pool.** In a deck of the progression's list, the adding picker and the hero swap list only the cards of the pool, with no switch to show the others. A card that is outside the pool (an imported deck, a pre-built deck, a deck moved into the list, a deck built for a later step and opened at an earlier one) stays in the deck, marked "Later pack", and the editor's note names the cards and offers Remove them. Save is never refused; the briefing is where the deck is refused.
- **Decks and Collection.** The progression's deck list is a list like any other, with a mark. The Collection chooser lists the progression's collection as locked, with "Follows the progression" in place of the switches.
- **Screen reader.** Each row and each mark has its words, and the path reads as a list (`docs/design-system.md`, Screen reader).

Exit: `pnpm browser shot` of the Campaigns tab, the Start sheet, the Progression screen, a briefing and an outcome in a progression, both themes, phone and expanded window; `ux` reports no block; `avoid-ai-writing` in detect mode on each new string.

## 4. The rest of the flow

- Several progressions: the panel lists them, and the briefing names the one the game is for.
- A step whose scenario leaves `src/campaign/playable.ts` shows as Coming later and holds no later step.
- History rows of a tagged run show the progression's mark; the Profile needs no change.
- `guide/` gets a page that says what the mode is and how a win counts; the README's feature list names it.
- This plan is deleted, and its citations point to the section that section 1 adds to the brief.

Exit: the full `pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm data check` are green; `reviewer` and `ux` report no block.

## Open for the user

Each has the agent's recommendation in Decisions. The work starts with those unless the user says otherwise.

- **The path.** The original release order first. The revised products' order (Revised Core Set, then the repackaged cycles) can be the second path.
- **Campaign mode.** The first build plays every step as a standalone game. A saga or a cycle with Campaign Mode played as a campaign save inside a progression is more work: the tag on a campaign's run, and the boons and burdens beside the pool.
- **The place.** A panel on the Campaigns tab, not a sixth dock entry.
- **Copies.** The mode does not hold the player to one Core Set's copies of a card.
