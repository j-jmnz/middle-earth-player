# Fell Summer

The data and readings of A Long-extended Party's second cycle, `fell-summer` (publisher `alep`; `docs/brief.md`, Data sources, Fan-made content), in four packs: The Shire's Reckoning (`TSR`), Strange News in Bree (`SNiB`), Fangs in the Dark (`FitD`) and The Brandywine Pursuit (`TBP`). The playable scenarios are listed in `src/campaign/playable.ts`. Their player cards are built (`docs/scenarios/alep-player-cards.md`).

## Data

| Scenario | Id | Packs | DragnCards deck, Normal and Easy | Encounter sets |
| --- | --- | --- | --- | --- |
| 1 | `pies-for-the-party` | TSR | QA2.1, QA2.1 | Pies for the Party, Distractions, Ruffians |
| 2 | `sundown-on-the-shire` | TSR | QA2.2, QA2.2 | Sundown on the Shire, Wolves, Shire's Edge, Distractions |
| 3 | `secrets-of-the-old-forest` | TSR | QA2.3, QA2.3 | Secrets of the Old Forest, Drawing Attention |
| 4 | `strange-news-in-bree` | SNiB | QA2.4, EA2.4 | Strange News in Bree, Drawing Attention, Wolf-cult |
| 5 | `fangs-in-the-dark` | FitD | QA2.5, EA2.5 | Fangs in the Dark, Bree-landers, Wolves, Shire's Edge |
| 6 | `the-brandywine-pursuit` | TBP | QA2.6, EA2.6 | The Brandywine Pursuit, Ruffians |

- **Sources.** Cards come from the DragnCards `alep` tables as Hall of Beorn shaped cards (`scripts/data/normalize/fan-made/alep-cards.ts`), the quest cards and encounter set lists from Hall of Beorn (`data/raw/hallofbeorn/Scenarios/`). A code is the pack's prefix (`307`, `308`, `309`, `310`) and the collector number padded to three digits. Hall of Beorn does not list The Brandywine Pursuit, so the build makes its scenario from the DragnCards rows (`UNLISTED_SCENARIOS`). The ledger is `data/printed/fell-summer.json`, every line read from the publisher's picture.
- **Rules.** The four sheets are `data/rules/alep-the-shire-s-reckoning.md`, `alep-strange-news-in-bree.md`, `alep-fangs-in-the-dark.md` and `alep-the-brandywine-pursuit.md`, and the publisher's errata and FAQ parts for the cycle are in `data/rules/alep-errata.md`. Each scenario's Setup paragraph is the span `alep.setup-<id>`.
- **Setup reader.** `scripts/data/normalize/fan-made/setup-fell-summer.ts` reads the Setup sentences of the stage 1A cards; the steps it names are in `setup-steps-fell-summer.ts` beside it. The build deals the piles from them (`scripts/data/normalize/scenario-piles.ts`); in a game the Setup is run by the `setup` records of the stage cards.
- **Two-sided encounter cards.** A card's `back` holds what its side B prints (name, type, traits, unique mark, stats and keywords), read from the pictures as `cards` rows of `data/overrides.json`. The four packs take the DragnCards row of the side they read (`sidedDragnRows`), so a keyword or Victory of side B is not on side A.
- **Second encounter deck.** The load lists' second shared deck is the pile `encounterDeck2`: the Wolf deck of Sundown on the Shire, the Scheme deck of Strange News in Bree, the Bree-landers deck of Fangs in the Dark and the River deck of The Brandywine Pursuit.
- **Bree-landers play area.** The Bree-landers objective (`309051`) and Wolfsbane Jack (`309052`) are moved from the staging area to the set aside pile (`scenarioPiles`, `data/overrides.json`): `alep.bree-landers-deck` sets them aside and they open the Bree-landers' own play area.
- **Easy counts.** DragnCards has no Easy deck for the three scenarios of The Shire's Reckoning, and its Easy decks of Strange News in Bree and Fangs in the Dark disagree with Hall of Beorn on some cards. Hall of Beorn's Easy counts are taken in both cases (`recommended`; the same tiebreak as `docs/scenarios/alep-standalone-scenarios.md`, Data). Read: the Hall of Beorn pages of the five scenarios it lists, `https://hallofbeorn.com/LotR/Scenarios/<title>`, and the publisher's errata page https://alongextendedparty.com/alep-errata-faq/ (silent on Easy counts); no source settles a disagreement. Agent recommendation. The rows are `scenarioCounts` in `data/overrides.json`.
- **Willow Scion (307090).** The card prints the wording of its erratum (`alep.errata.307090`), and the ledger holds the printed text.

## The Mirror of Galadriel's Wave sets

Three Wave objectives of The Mirror of Galadriel take a set of The Shire's Reckoning: Wolf-cult (`505031`), Wolves (`505041`, with Great Wolf set aside) and Ruffians (`505042`, without Ruffians on the Rise). The records are with the other Waves in `src/effects/authored/alep-standalone-scenarios/the-mirror-of-galadriel-*.ts`; Perp Lewis's Forced follows `alep.errata.505042`. Readings not listed are literal.

- **Salone Wolf-claw (`505031:B:1`).** Every enemy in play, Salone included, has the second "Last Gasp: Retreat 2." while he is in play; an enemy in a discard pile does not (`rr.in-play-and-out-of-play`). With a Last Gasp of its own, the first player orders the two (`rr.forced`). An enemy destroyed at the same time as Salone does not get it (recommended: agent recommendation; no rule or ruling covers a gained Last Gasp).
- **Perp Lewis (`505042:B:1`).** "Cannot optionally engage" also bars the offer to engage a revealed wave card (`alep.faq-the-mirror-of-galadriel-decks`), which is an engagement the player chooses (recommended: agent recommendation; no source settles it).
- **Ruffians beside two active locations (`307044:A:1` and its twins).** "The active location" is that of the player engaged with the enemy, the first player's for one in the staging area (recommended: agent recommendation; `alep.the-mirror-of-galadriel-active-location` speaks of player card effects only, and a web search found no ruling: https://alongextendedparty.com/alep-errata-faq/).

## Shared encounter sets

The records of Distractions, Drawing Attention, Wolves, Wolf-cult, Ruffians and Shire's Edge (307024 to 307048) are `src/effects/authored/fell-summer/set-fell-summer.ts`. The rules they rest on are `alep.last-gasp`, `alep.turncoat-characters`, `faq.additional-attacks` and `rr.guarded`. Readings not listed are literal.

- **Last Gasp (`alep.last-gasp`).** The player engaged with the enemy resolves it, else the first player (an enemy destroyed in the staging area too, whoever revealed it). Effects heard at one time resolve oldest card first (recommended: agent recommendation; no rule or ruling orders them). "Trigger the Last Gasp effect of X" resolves it while X stays in play.
- **Drawing Attention (307024:A:1).** X is 6 minus the tens digit, never below 0 (`span-settled`, `rr.modifiers`).
- **Hasty Retreat (307026:A:1).** Only cards with a printed cost count. The first player chooses one at a time until the total is at least X; with less than X in all, every such card goes (recommended: agent recommendation; no source settles it).
- **Droppin' Eaves (307027:A:2).** "This way" is the progress of this Forced effect: only then 3 more threat and the discard pile. Defeated by the players it goes to the victory display (`literal`).
- **Distracting locations (307028 to 307030).** Each player decides alone and may pay only when the benefit would change something for them (`span-settled`, `rr.may`, `rr.effects`). We've Got Time! gives every Distracting location in play 1 token and an active one 1 more (`literal`).
- **Shire's Edge (307032 to 307034).** The facedown card waits in the first player's play area and is dealt to the next enemy that attacks that player (`literal`). The first player is read when the location is explored (recommended: agent recommendation; no source settles it).
- **Wolves (307035 to 307039).** "Reveal that location" reveals that exact card (`literal`). The additional attack of Savage Pup discards the earlier shadow cards and deals a new one (`span-settled`, `faq.additional-attacks`).
- **Pack Defender (307038:A:1).** Damage to another Wolf enemy goes on a copy of Pack Defender while it has hit points left, on the most damaged copy first and then the oldest, as Morgul Bodyguard does (recommended: agent recommendation; no source settles it). A copy does not take damage aimed at a copy.
- **Ruffians (307044 to 307047).** X is the current Threat of the active location with its modifiers, 1 with none, and changes as the active location changes (`span-settled`, `rr.modifiers`).
- **Burly Bouncer (307047:A:2).** The location is out of play while facedown and is revealed whenever the Bouncer leaves play (`span-settled`, `rr.guarded`, `rr.reveal`).
