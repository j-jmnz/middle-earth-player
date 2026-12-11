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

- **Player Objective.** Type `player-objective` (`Player Objective`), deck-legal by type (`src/catalog/deck-legal.ts`), read from the DragnCards type of the card. Keep It Secret (`307021`), Rods of the Five (`308011`), Tower of Orthanc (`309050`) and Masters of the Forest (`310084`). The engine half is the `player-objectives` family (`src/rules/families/player-objectives/`, `src/catalog/families/player-objectives.ts`); the side A records are in `src/effects/authored/families/player-objectives.ts`, the side B lines are written with the packs that print them.
  - **Where it lives.** A deck holds it outside the deck, as it holds a contract: the deal sets it aside as its player's card. It comes into play at the end of Setup, after every Setup effect of player, encounter, quest, campaign and nightmare cards and before the first round (`alep.faq-player-objectives`, second answer; `span-settled`): the settle sweep of the family puts it into its owner's play area showing side A and its Setup resolves in a frame of its own. The table shows it as a contract.
  - **Opt in.** Each player in turn order (the first player first) is asked whether to opt in, paying the cost the card prints; the card then flips. The opt-in is a modifier `optedIn` on the card for each seat (the condition `optedIn` reads it). The threat token of Keep It Secret is that mark: it costs no threat. A player that opted in uses the card's side B Actions and Responses, whoever controls the card; a player that did not cannot (`alep.faq-player-objectives`, first answer; `span-settled`). The family bars a use by a seat that did not opt in (`triggerBar`), so a side B record needs only `anyPlayer: true`. The Setup of Masters of the Forest asks only a player that controls a Woodman, Ranger or Wose hero. X of Rods of the Five and Tower of Orthanc counts the heroes of all players and is at least 0 (`literal`).
  - **Two decks, one title.** Only one copy of a title is put into play for the table, under the first seat whose deck held it; the other copy stays set aside, out of the game. The FAQ example puts one Keep it Secret into play for three players who each opt in on it, and the card prints no per-player copy. Status: `recommended` (no ruling names two copies; a web search for the FAQ, BoardGameGeek and the forums found none: agent recommendation).
  - **Deck size.** A player objective is put into play from outside the deck, as a contract is (`alep.faq-player-objectives`), so it counts toward no deck minimum (`src/catalog/deck-save.ts`, `src/screens/deck/status.ts`), and the side deck and the import refuse it as they refuse a contract. The deal sets it aside (`families/player-objectives/place.ts`).
- **Fulfil Your Oath** (`309049`) is a `player-side-quest`.

## Readings

- **Hungry Creature (`307023`).** RingsDB lists it as a player card. Its picture is a red encounter enemy with "-" for every stat. The card is an enemy, not deck-legal (override `cards` in `data/overrides.json`); its ledger lines are read from the picture because The Riddle-game deals it. Source: the picture, which wins over a source (`.claude/rules/authority.md`).
- **Ring Wall A and Ring Wall B (`309046`, `309047`).** Their type is Attachment, so the catalog calls them deck-legal. The printed text says they cannot be included in a deck: Castellan Wilhelm puts them into play (`alep.faq-309037`). Keeping them out of a deck pool is the work of the effect records.
- **Two-sided cards.** The ledger holds the lines of each side under its own side key, with no "Side A" label.

## Errata and FAQ

The publisher's errata page prints no erratum of a card in these packs that a deck can hold. Its FAQ answers on them are spans of `data/rules/alep-errata.md` (column 2): `alep.faq-player-objectives`, `alep.faq-307004` (Lobelia), `307014` (Frodo Baggins), `307022` (The Riddle-game, with Hungry Creature), `308008` (Emissary of the East), `308010` (Word of Persuasion), `309037` (Castellan Wilhelm), `309038` (Saruman), `309039` (the Fear attachments, Man of the Mountain), `309046` (Ring Wall A and B), `309048` (The White), `309050` (Tower of Orthanc), `503069` (Beyond the Original Bargain) and `505062` (The Gifts of Galadriel). The answers on Master Burglar, Word of Healing, the Bree-landers and the Turncoat Rules are not transcribed: they belong to a scenario or to cards that are out of scope. The page marks the set of `TFS` cards by the cycle's numbering; the codes here are the pack's (`308008` is `TFS 8`, `309037` is `TFS 37`).

### The Shire's Reckoning

Each reading below is `recommended`: the ALeP FAQ spans in `data/rules/entries.json` (`alep.faq-307004`, `alep.faq-307014`, `alep.faq-307022`, `alep.faq-player-objectives`) and a web search (https://www.fantasyflightgames.com/media/ffg_content/lotr-lcg/support/LotR-FAQ.pdf, https://wiki.lotrtcgpc.net/wiki/Rules_and_Rulings) found no ruling for these fan-made cards. The recommendation settles the point.

- **Tom Bombadil Response (`307002:A:2`).** "After you play a Song card" is two records that share one once-per-phase limit (`limitGroup`): one for a Song attachment played, one for a Song event resolved (heard after the event is in the discard pile). The damage goes to an enemy in an engagement area; the heal goes to any damaged character. Agent recommendation.
- **Tom Bombadil X (`307002:A:1`).** X is his Willpower (his printed Willpower is X; Attack and Defense print 0). A Song event attached by Goldberry counts. Agent recommendation.
- **Goldberry Response (`307003:A:2`).** The event is attached after it resolved, so its effects are done. It holds a blank text box and counts as a Song attachment while attached; it stays an event in every other way. Agent recommendation.
- **Lobelia (`307004:A:1`).** The app lets a player peek at the other seat's hand (docs/brief.md, two-handed play), so the line needs no rule and no record. It stays open until the ledger marks it inert (a `data/` change).
- **Bilbo Baggins (`307009:A:1`).** Flavor text is not in `data/cards`; the line stays open until the data carries it.
- **Frodo Baggins (`307014:A:2`).** The record is `unblankable` (alep.faq-307014). A card that discards him from play and his destruction by damage both lose the game.
- **A Burglar Indeed! (`307019:A:2`).** "A card with a guarded attachment" is an enemy in play or a location with a set-aside Guarded attachment on it.
- **Keep It Secret side B (`307021:B:1`, `B:2`).** The Action has no limit, so a player may repeat it. The secrecy level is 20 plus the raises the seat holds. The Response needs at least 3 living players, so it is never offered in the app.
- **The Riddle-game (`307022`).** "The Birthday-present" is any attachment with a Guarded record; the Thief is chosen by the player when several heroes exist. Removal of the Thief under three damage tokens may leave the player with no hero, which eliminates them.
- **Hungry Creature (`307023:A:2`).** Threat and printed cost count as 0 when they are X or absent (alep.faq-307022). The engaged player answers; declining places the damage token.
