# The Mirror of Galadriel

## Encounter readings (recommended; no source settles them)

Read: https://alongextendedparty.com/alep-errata-faq/, https://alongextendedparty.com/available-content/, https://alongextendedparty.com/2025/09/24/the-mirror-of-galadriel/, https://alongextendedparty.com/2025/11/18/the-mirror-of-galadriel-is-now-available/, https://alongextendedparty.com/2026/09/16/announcing-the-mirror-of-galadriel-set-2/ and https://alongextendedparty.com/2026/11/24/the-mirror-of-galadriel-set-2-is-now-available/, and a web search of BoardGameGeek, the lotrlcg subreddit and Hall of Beorn (no thread on this scenario). None of them rules on these points, so each is `recommended` (agent recommendation).

- Fall Back! (505054:A:2): "only 1 copy per explored location" is a limit of each location. The first copy marks the explored location until the end of the phase (verb `MarkSubject`); the other copies see the mark.
- The One Ring (505044:A:3): the numbers a hero prints are the literal amounts of its own effect records. The Ring-lord player chooses one of them when the Ring attaches; every amount of that value in the hero's records is read as twice itself while the Ring lies on the hero. A hero with one number has it chosen. Attributes are never offered.
- The Boss (506071:B:1): the seed chooses the Suspect. It loses "Cannot have attachments" while The Boss is in play.
- Wraiths from the North (506083:A:1): each placed card is an Undead enemy with 1 Threat, 1 Attack, 1 Defense and 1 hit point, engaged with its player until it leaves play.
- Dunlendings from the South (506085:A:1): the raise follows the draw (rr.then). A player whose deck is empty draws nothing, so the threat is not raised for them and the draw does not count towards the 3 or more that stops the surge: the card gains surge when no player raised it by 3 or more.
- Shoddy Defenses (506082:A:1): when players tie for the most attachments, the first of them in turn order from the player who revealed the card chooses. The surge is read before any choice.
- Oatbarton Gate (506073:A:1): the Pick of an engaged enemy is its Travel cost (rr.travel): a player with no enemy engaged cannot travel there (the literal line). The enemy that returns is considered engaged with the traveler until the end of the round.
- Take It Gandalf! (506072:B:1): the Villain objective that Setup flipped into the staging area runs instead of the reveal of the set-aside Villain; The One Ring stays on Gandalf, Corrupted side up.

## Mirror log and boon readings (recommended; no source settles them)

Sources read: the same pages as the Encounter readings above; none rules on these points.

- Boon copies: stage 1B (505005 B:1) sets aside every copy of every boon of the box (`BOON_COPIES`, `mirror/earn.ts`), Set 2 included. Boons are never dealt otherwise.
- The log is one list of boon codes per player per Villain objective (`alep.the-mirror-of-galadriel-mirror-log`), one code for each copy. Choosing the Villain objective picks that log. A copy count never passes the printed copies.
- An earned boon goes into the earner's log and into play at once, on a host the player chooses. A boon with no host stays set aside and stays in the log. A boon earned in a lost game stays in the log.
- 505006 and 505007: X is the progress on the stage. The earn is optional. 505006 gives a random Tier 1 boon, 505007 a chosen Tier 1 or Tier 2 boon.
- Easy mode is the app's Easy difficulty. The deal puts 506068 Easy Mode in the encounter deck; at Before Player Setup an Easy game resolves its Setup after the four chosen objectives (it attaches to Siege of Middle-earth, which the Scenario's Setup has put into play), and any other game removes it with the objectives not chosen. `mirror.is easy` reads the card in play (506068:A:2). In Easy mode each player may earn a random Tier 1 boon at 505005 B:1.
- The briefing control starts from the newest finished game of the scenario for the same player seat and Villain, an offline game (`standalone_games.result.mirror`) or an online one (the run's `setup.mirror`, the player's own seat). An older app is refused (`mirror=1`, update needed).
- 506079: the number of ready attachments is read before they exhaust.
- "Unearned boons" (506078, 506080) are set-aside copies whose code is not in the searcher's log. Both searches may also take a deck-legal ally from the collection.
- The Retreat Response window runs in a frame (verb flag `runsInFrame`).
- A group spend whose actor is eliminated asks the first player to choose.
- Gandalf's top cards (506087 B:2, `alep.the-mirror-of-galadriel-2-villain-gandalf`; `mirror/deck-top.ts`): from the moment Gandalf shows his Villain side, the top card of each deck lies faceup and is read as in the hand. An ally or an attachment that could be played (its play checks, a host, a cost the heroes can pay) is played at once, in any window: the player chooses which heroes spend the cost, any resource pays, and an attachment's host is chosen. It counts as played. An ally gains turncoat as soon as it enters play (it turns into an enemy engaged with that player). A unique top card with a copy in play is discarded, and the next card is read the same way. A card that cannot be played stays on top.
- An event on top (reading, agent recommendation): it is not forced. It is offered as an Action or Response from the top, any hero paying for it ("Joe must play Hasty Stroke ... to cancel it" is read as the offer at that window, not a forced play, because a Response may be passed). A player-side quest on top is offered the same way.
- The cost of an attachment is read for its first host when it has several (a host that lowers the cost is not used to choose one).

## Travel, token and resource readings (recommended; no source settles them)

Sources read for the four points below: the ALeP errata and FAQ page (https://alongextendedparty.com/alep-errata-faq/, no entry for them), and a web search of BoardGameGeek, the lotrlcg subreddit and the ALeP site (no thread on them). The local rules text of `rr.cost`, `rr.travel`, `rr.then` and `ats.prowl` (data/rules/entries.json) is the nearest authority. Status `recommended` for each.

- East Farthing (506078:A:1), a hand of fewer than 2 cards: the Travel cost "Discard 2 random cards from your hand" is paid in full (`rr.cost`, `rr.travel`), so the traveler cannot travel there. The engine already reads the first player's discard of The East Bight (01094:A:1) the same way. The search that follows is optional.
- Corsairs from the West (506086:A:1): the player moves the token of each hero to an enemy they choose for that hero; the heroes may send theirs to different enemies or to the same one. The words "from each hero ... to an enemy" name no limit of one enemy.
- One Ring to Rule Them All (505058:A:2): the parenthesis "any character they control instead" replaces the whole choice ("the deserter character they control with the highest Attack"), so with no deserter the revealer chooses any character they control, whatever its Attack.
- Clouds Over Pelennor (505053:A:2): the players as a group discard X resources, or as many as they hold when they hold fewer (the Prowl discard of `ats.prowl` reads "or as many as they can"); each player decides for their own heroes, in turn order. No resources are discarded only when X is 0 or no hero holds one, which is when the card gains surge.

## Table

The Table step (`docs/agents/agent-brief.md`, Scenario procedure; test `src/play/scenarios/the-mirror-of-galadriel-table.test.ts`; layout `Layout.mirror` in `test/harness/mirror/layout-mirror.ts`; moments `test/scenarios/the-mirror-of-galadriel/screens.ts`). Code: `readouts/standalone-scenarios/mirror.ts`, `mirror-words.ts`, `cards/alep/mirror-mark.ts`, `words/alep/mirror.ts`, `words/asks/the-mirror-of-galadriel.ts`. Pieces are listed in `docs/design-system-table.md`, The Mirror of Galadriel's table pieces

- **Per-player active locations** (`505019:A:1`, `alep.the-mirror-of-galadriel-defense`): the data build sets `widgets.secondActiveLocation` from "Each player can have an active location" (`scripts/data/normalize/scenarios.ts`), so the first and second seat's active locations are two table slots, as in Fisherman's Dock. Between two players a "P1" or "P2" tag stands under each slot, and a screen reader hears "Player 1's active location" and "Player 2's active location". A game of three or more players uses the same two slots (`mirror/active.ts`).
- **The wave decks** (`505019:A:2`, `505006:A:1`, `505007:A:1`, `505008:A:1`): the Wave 1, Wave 2 and Villain decks lie out of play and have no place on the table. One dial, "Waves" (`mirror-waves`), counts the current deck and lists the three; it warns when the current deck is empty. The dials stand in this order: Ring, Waves, Boons.
- **The Villain and Sauron, The One Ring and the Ring-lord** (`505044:A:2`, `505057:A:1`, `505008:B:2`): one dial, "Ring" (`mirror-ring`, the word "Free" on the Tempting side and "Held" on the Claimed side), names the bearer, the Ring-lord player, the side of the Ring and the Villain in play with its damage and the Commanders that shield it. The hero that bears the Ring wears the "Ring-lord" pill. The Villain and Sauron are enemies in the staging area, drawn as every enemy is.
- **Time counters, Defense and Retreat** (`505006:B:1`, `505007:B:1`, `505008:B:1`, `505005`): reused as they are. The stage cards show their time counters and Defense as every Time and Defense stage does; a Retreat is an effect that moves progress at once, so it has no piece of its own and the log says it.
- **Turncoat and Deserter marks** (`505058:A:2`, `505057:A:1`): the pills "Turncoat" and "Deserter" (`mirrorMark`); a turncoat character is an enemy engaged with its former controller.
- **Gandalf's faceup deck tops** (`506087:B:2`): the deck pile of each player shows its top card faceup once Gandalf shows his Villain side (`deckTopFaceUp` reads `mirror.topFaceup`), as the deck of a hero that plays from the top does.
- **The boons and the Mirror log** (`505005:B:1`, `505006:B:2`, `505007:B:3`): the boons in play lie attached to their hero or in the play area as any card does. One dial, "Boons" (`mirror-boons`), reads B per player (two players: "3 · 1") and lists each player's log with the copies.
- **The module choice** (`505005:A:1`): the Setup asks the first player for the Scenario, the Villain, Wave 1 and Wave 2 objective, each a row with the objective's title.
- **Choice words** (`words/asks/the-mirror-of-galadriel.ts`, `words/alep/mirror.ts`): the Picks the families word as a bare "Choose" have an entry; the earn and search branches say their result. The options the engine builds (`double<N>` of 505044:A:3, `discard` and `retreat` of an attachment, `engage` and `stay` of a wave card, the heroes that pay for a card from a deck top) use the families' sentences.

