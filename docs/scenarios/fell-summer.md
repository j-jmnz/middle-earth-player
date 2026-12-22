# Fell Summer

The data and readings of A Long-extended Party's second cycle, `fell-summer` (publisher `alep`; `docs/brief.md`, Data sources, Fan-made content), in four packs: The Shire's Reckoning (`TSR`), Strange News in Bree (`SNiB`), Fangs in the Dark (`FitD`) and The Brandywine Pursuit (`TBP`). The six scenarios are built as data only; none is in `src/campaign/playable.ts`. Their player cards are built (`docs/scenarios/alep-player-cards.md`).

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
- **Setup reader.** `scripts/data/normalize/fan-made/setup-fell-summer.ts` reads the Setup sentences of the stage 1A cards; the steps it names are in `setup-steps-fell-summer.ts` beside it. No family runs them yet.
- **Two-sided encounter cards.** A card's `back` holds what its side B prints (name, type, traits, unique mark, stats and keywords), read from the pictures as `cards` rows of `data/overrides.json`. The four packs take the DragnCards row of the side they read (`sidedDragnRows`), so a keyword or Victory of side B is not on side A.
- **Second encounter deck.** The load lists' second shared deck is the pile `encounterDeck2`: the Wolf deck of Sundown on the Shire, the Scheme deck of Strange News in Bree, the Bree-landers deck of Fangs in the Dark and the River deck of The Brandywine Pursuit.
- **Bree-landers play area.** The Bree-landers objective (`309051`) and Wolfsbane Jack (`309052`) are moved from the staging area to the set aside pile (`scenarioPiles`, `data/overrides.json`): `alep.bree-landers-deck` sets them aside and they open the Bree-landers' own play area.
- **Easy counts.** DragnCards has no Easy deck for the three scenarios of The Shire's Reckoning, and its Easy decks of Strange News in Bree and Fangs in the Dark disagree with Hall of Beorn on some cards. Hall of Beorn's Easy counts are taken in both cases (`recommended`; the same tiebreak as `docs/scenarios/alep-standalone-scenarios.md`, Data). Read: the Hall of Beorn pages of the five scenarios it lists, `https://hallofbeorn.com/LotR/Scenarios/<title>`, and the publisher's errata page https://alongextendedparty.com/alep-errata-faq/ (silent on Easy counts); no source settles a disagreement. Agent recommendation. The rows are `scenarioCounts` in `data/overrides.json`.
- **Willow Scion (307090).** The card prints the wording of its erratum (`alep.errata.307090`), and the ledger holds the printed text.

## The Mirror of Galadriel's Wave sets

Three Wave objectives of The Mirror of Galadriel name sets of The Shire's Reckoning: Wolf-cult (`505031`), Wolves (`505041`) and Ruffians (`505042`). Their cards are now in `data/cards`, and they are not dealt to the Mirror. To deal them, the Mirror's scenario needs the three sets as added cards (`scripts/data/campaign-defs.ts`), with Great Wolf set aside for `505041` and Ruffians on the Rise removed for `505042`. The Wolf and Wolf-cult cards also need the cycle's rules (`alep.wolf-deck`, `alep.last-gasp`), which no family runs yet.
