# ALeP player cards

The player cards of A Long-extended Party's packs whose scenarios are not built (publisher `alep`; `docs/brief.md`, Data sources, Fan-made content). The cards are data only: no effect record, no scenario. The player cards of Oaths of the Rohirrim are in `docs/scenarios/oaths-of-the-rohirrim.md`.

## Products

- **Packs.** Eight products with `publisher: "alep"`, `home: null` and `playerCardsOnly: true` (`scripts/data/product-defs.ts`): The Nine are Abroad (`TNaA`, 501), The Siege of Erebor (`TSoEr`, 502), The Shire's Reckoning (`TSR`, 307), The Hobbit (`THo`, 503), Strange News in Bree (`SNiB`, 308), Fangs in the Dark (`FitD`, 309), The Mirror of Galadriel (`TMoG`, 505) and The Brandywine Pursuit (`TBP`, 310). `home: null` means no campaign yet; the scenario's own phase sets it. A card's collector number is its RingsDB position (the DragnCards table prints "0.A" for Brand son of Bain, so `502993` comes from RingsDB).
- **What is built.** Only the cards RingsDB lists in these packs (`ALEP_PACKS`, `scripts/data/sources/ringsdb.ts`). The DragnCards `alep` rows of a `playerCardsOnly` product are used only for those cards, so no quest, encounter or setup card of an unbuilt scenario enters the data. The Shadow of the Shire and The Mirror of Galadriel Set 2 are not synced: none of their cards is in scope.
- **Official cards.** RingsDB also lists official cards in ALeP packs (`04101`, `02072`, `19084`, `131005`, `08112`, `12001`). They keep their official record and get no ALeP printing (`withoutOfficialReprints`, `scripts/data/normalize/load-raw.ts`).
- **Version.** The pictures of every ALeP set are already pinned in the `alep` source (listing 2026-12-06), so the new cards carry the same version as the Oaths of the Rohirrim cards.

## Cards left out of the deck pool

A card only its scenario deals or names is in `outOfScope` in `data/overrides.json` (not deck-legal, reason per code, "built with" its scenario): the treasures of The Hobbit (`503008` to `503023`) and The Mirror of Galadriel (`505009` to `505018`), Bilbo Baggins (`503007`) and Master Burglar (`503071`) of The Hobbit and the Thorin's Company contract (`503070`). The treasures of The Shadow of the Shire and of the second Mirror of Galadriel set, Into the West and Frodo Baggins (`500006`) are in packs that are not synced.

## Card types

- **Player Objective.** Data side only: type `player-objective` (`Player Objective`), deck-legal by type (`src/catalog/deck-legal.ts`), read from the DragnCards type of the card. Keep It Secret (`307021`), Rods of the Five (`308011`), Tower of Orthanc (`309050`) and Masters of the Forest (`310084`). The engine plays none of them yet.
- **Fulfil Your Oath** (`309049`) is a `player-side-quest`.

## Readings

- **Hungry Creature (`307023`).** RingsDB lists it as a player card. Its picture is a red encounter enemy with "-" for every stat. The card is an enemy, not deck-legal (override `cards` in `data/overrides.json`); its ledger lines are read from the picture because The Riddle-game deals it. Source: the picture, which wins over a source (`.claude/rules/authority.md`).
- **Ring Wall A and Ring Wall B (`309046`, `309047`).** Their type is Attachment, so the catalog calls them deck-legal. The printed text says they cannot be included in a deck: Castellan Wilhelm puts them into play (`alep.faq-309037`). Keeping them out of a deck pool is the work of the effect records.
- **Two-sided cards.** The ledger holds the lines of each side under its own side key, with no "Side A" label.

## Errata and FAQ

The publisher's errata page prints no erratum of a card in these packs that a deck can hold. Its FAQ answers on them are spans of `data/rules/alep-errata.md` (column 2): `alep.faq-player-objectives`, `alep.faq-307004` (Lobelia), `307014` (Frodo Baggins), `307022` (The Riddle-game, with Hungry Creature), `308008` (Emissary of the East), `308010` (Word of Persuasion), `309037` (Castellan Wilhelm), `309038` (Saruman), `309039` (the Fear attachments, Man of the Mountain), `309046` (Ring Wall A and B), `309048` (The White), `309050` (Tower of Orthanc), `503069` (Beyond the Original Bargain) and `505062` (The Gifts of Galadriel). The answers on Master Burglar, Word of Healing, the Bree-landers and the Turncoat Rules are not transcribed: they belong to a scenario or to cards that are out of scope. The page marks the set of `TFS` cards by the cycle's numbering; the codes here are the pack's (`308008` is `TFS 8`, `309037` is `TFS 37`).
