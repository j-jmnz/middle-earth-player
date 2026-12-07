# The Battle for the Beacon

Children of Eorl (`CoE`) part 2, standalone only, on Easy and Normal (QA1.2, EA1.2; difficulty level 7, `alep.difficulty-the-battle-for-the-beacon`). Encounter sets The Battle for the Beacon, Dunlending Warriors and Faithless Rohirrim (`alep.setup-the-battle-for-the-beacon`). The rules the scenario owns are the beacon (the objective Erelas Beacon and the double-sided side quest Reclaim the Beacon / Defend the Beacon), the Time 3 stage 2B and the attack limits of Narrow Stair; it deals no Looter, Devoted, Vast or loot pile card. The box file (`docs/scenarios/oaths-of-the-rohirrim.md`) holds the Easy counts. Status words are those of the box file, Readings: `literal`, `span-settled`, `researched`, `recommended`. Each key is the scan-read ledger line (`data/printed/oaths-of-the-rohirrim.json`), `<code>:<side>:<line>`.

- ALEP = https://alongextendedparty.com/alep-errata-faq/ (the publisher's errata and FAQ: no item on this quest; silent on every card below)
- VOP = https://visionofthepalantir.com/2024/05/09/battle-for-the-beacon/ (a fan review, not a ruling)
- VOP2 = https://visionofthepalantir.com/2026/02/03/qotw-battle-for-the-beacon/ (reviews only, no rules answer)

No official ruling and no community answer settles a `recommended` line below: the researcher's searches of card databases, BoardGameGeek and the lotrlcg subreddit found no thread on these cards, and ALEP and the two reviews are silent.

## Data

- **Piles.** Stage 1A's Setup sets Host of Rohan (300060) aside, adds Erelas Beacon (300059), 1 Per Player Enraged Dunlending (300061) and the side quest (300070, Reclaim side up) to the staging area and searches Surrounding Grassland (300065) as the active location; the piles do all of them (`data/scenarios/the-battle-for-the-beacon.json`: 4 Enraged Dunlending with `perPlayer: 1`, so the copies the seats did not take stay in the encounter deck, `encounterCodes`; 1 Grassland active and 2 in the encounter pile, the 3 of the set). No pile fault of the kind Ambush at Erelas had: the load list stages the copies of four players and the engine takes one for each seat.
- **Quest points.** Stage 1B prints 12 (`.cache/pictures/5866cf9b-6f5d-4929-bb90-a8875e92277b.B.png`); the data holds 12 on both sides, as for every stage. Stages 2B and 3B and both sides of the side quest print a dash (`72a2a2e9-dfff-4358-847b-a4fcd72f29be.B.png`, `ec28d3c0-20da-4533-baba-a6551367480e.B.png`, `53dcedb3-3640-4655-a150-9d0dd534a126.A.png` and `.B.png`): the data has null, which is right. A side quest with no quest points is never defeated by progress; its own cap decides (Readings, Beacon).
- **Back name.** Hall of Beorn gives the side quest's back no name (`back.name` null); the picture prints "Defend the Beacon" and four cards name it (300089:A:1, 300089:B:3, 300090:A:1, 300070:B:3). Build sets `back.name` with an override on 300070 (`set.back.name`, scan 300070.B).
- **Easy counts.** Four cards carry an override for the box file's Easy reading (300034 Wild Ravager 1, 300039 Recreant Rider 2, 300040 Deadly Defector 1, 300067 From All Sides 1). The Normal deck is 42 cards before the Setup (37 in the encounter pile, 4 Enraged Dunlending, the third Grassland), the figure of VOP; Easy is 29 against VOP's 31 (recommended; read: VOP, no source lists the removed cards or settles it; agent recommendation).
- **Unknown keyword tokens.** The build lists Archery X, Guarded and Time X forms as unparsed. This scenario prints `Archery 1` and `Archery 2` (parsed keywords: Surrounding Grassland, Hillman Scout) and `Time 3` (a `Time` record, as every Time X card has), and no Guarded or Archery X line.
- **Setup reader.** `scripts/data/normalize/setup-oaths-of-the-rohirrim.ts` reads the three Setup sentences of 300088 (Beacon and per-player Dunlendings, the double-sided side quest, the search); no new step is needed. No `discardToStaging` here: 300089:A:1 and 300090:A:1 are When Revealed lines (`DiscardUntil` with `AddToStaging`), that step is The Horse Lord's Ire's Setup.

## Beacon

Sources read for the beacon: https://visionofthepalantir.com/2024/05/09/battle-for-the-beacon/ (agrees with the printed lines, no ruling), https://alongextendedparty.com/alep-errata-faq/ (silent). Where VOP only repeats the card the reading is `span-settled` by the ledger line.

- **Control** (`300070:A:1`, `300070:B:1`, `300062:A:1`, `300088:B:2`, `300089:B:4`, `300090:B:4`; span-settled). The Dunlendings control the beacon while the side quest shows Reclaim the Beacon, the players while it shows Defend the Beacon; each side's first line says so. Nothing else changes control.
- **Hit points and the loss** (`300059:A:2`; researched, VOP "if the Beacon takes damage equal to its hit points, you lose"). X is 2 plus 3 for each player; the Beacon is an objective that is never destroyed (`rr.hit-points` speaks of characters and enemies): the players lose when its damage reaches X. The loss waits until the Responses to the damage have been offered, so `300070:B:3` can cancel it (recommended: the printed Response is useless if the loss came first). No source settles it.
- **Damage and cancel** (`300070:B:3`; researched, VOP "progress can be removed from Defend the Beacon instead of placing damage"). The player chooses how many progress to remove, from 0 to the lesser of the progress and the damage just dealt; the damage on the Beacon drops by that much. At 0 progress the card flips to Reclaim the Beacon, and the Dunlendings control the beacon again.
- **Redirected damage** (`300061:A:2`; recommended). All damage the attack deals to the defending character goes to the Beacon: the defender takes none, and a shield or "after damage" effect of the character finds nothing to answer. No source settles it.
- **Progress cap and flip** (`300070:A:2`, `300070:B:2`; span-settled by `hrd.current-quest`: "any progress beyond the current quest's quest points is discarded", and the card prints no quest points, so its own cap is the one that applies). X is 2 plus 1 for each player; progress above X is not placed. Reclaim the Beacon with X progress flips to Defend the Beacon keeping all progress; Defend the Beacon with X progress stays as it is. Progress reaches the side quest only as `hrd.current-quest` says: the first player chooses it as the current quest, and the active location takes its progress first.
- **Shadow cards immune** (`300070:B:1`; researched, VOP). A shadow card dealt to an enemy cannot be chosen or affected by a player card effect (`rr.immune`); the enemy itself is not immune. The same reading as the existing records of `904410:A:2`.
- **Staging enemies** (`300070:A:1`; researched, VOP). While Reclaim the Beacon shows, an enemy in the staging area takes no damage from any source and no player can engage it by optional engagement; the engagement check still engages it. The Beacon's own damage is not damage to an enemy.
- **Time 3** (`300089:B:1`, `300089:B:2`; span-settled by `mec108.time-x`: counters are put on when the card is revealed, one comes off at the end of each refresh phase). Stage 2B is revealed with 3 counters; the counter comes off at the end of the refresh phase, before the end of the round, so the stage's Forced effect at the end of the round sees the count after the removal: it deals its damage in rounds 1, 2 and 3 and advances to 3A at the end of round 3 (3 players or more: 2 damage each round). The Time keyword's own triggered effect (`lastTimeCounterRemoved`) has no listener on this card. The order of the removal and the Forced effect is the one the engine gives every Time stage; Tests proves it with a scene.
- **3B at the round it enters** (`300090:B:4`; recommended). 3A flips the side quest to Reclaim the Beacon, so the Dunlendings control the beacon when stage 3B appears at the end of the round that advanced 2B. The end-of-round line of 3B is not heard at that same end of round: its card was not in play when the moment began. The players lose or win at the end of the next rounds. No source settles it.

## Readings

### Dunlending Warriors and Faithless Rohirrim

Sources read for these enemies and treacheries: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2024/05/09/battle-for-the-beacon/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300033:A:1` (recommended). The engaged player discards 1 random card from their hand, then each other copy of that card, matched by title, in their hand and each card they control in play (heroes' attachments and allies). An empty hand discards nothing and no copy is discarded then. No source settles it.
- `300034:A:1` (recommended). The Forced effect is heard by Wild Ravager in the staging area or engaged. With one player that player is chosen; the engagement raises no engagement check. No source settles it.
- `300034:A:2` (recommended). The attacking enemy takes no damage from any source until the end of the round (the same record as `902909:A:2`). No source settles it.
- `300035:A:1` (recommended). The engaged player chooses the hero. The non-unique enemy is any enemy engaged with them, the Berserker itself included when no other is engaged. No source settles it.
- `300036:A:2` (recommended). The engaged player chooses among allies tied for the highest printed cost; no ready ally, nothing happens. No source settles it.
- `300036:A:3` (recommended). The defending player exhausts one character with current Attack 3 or more (the line says "Attack", not "printed"); the shield of a modifier counts. None qualifies: nothing. No source settles it.
- `300037:A:2` (researched). The next enemy that engages a player after the card is revealed, by any engagement (check, optional engagement, a card effect, a silent engagement), cannot take damage until the end of the round and returns to the staging area after it attacks this round, the attack being made first. Unused, the effect lapses at the end of the round. VOP: "targets the next enemy engaged this round, not the next enemy revealed".
- `300038:A:2` (recommended). A History of Strife is an encounter side quest (quest points 4): it stays in the staging area, so the granted Forced effect holds for every Dunland enemy in play, and those that come later, while the card is in play. The engaged player discards a resource from a hero they choose; none to discard: nothing. No source settles it.
- `300039:A:1` (recommended). Whenever Recreant Rider enters the staging area (revealed, returned, or put there) it makes an immediate attack against the first player from the staging area and stays there; no engagement. No source settles it.
- `300040:A:1` (recommended). The last player in turn order; with one player that player. No source settles it.
- `300040:A:2` (recommended). The clause is read when the shadow effect resolves: an enemy that attacked from the staging area (an immediate attack, Surprise Attack's return) is in it; an engaged enemy is not and nothing happens. No source settles it.

### Locations and treacheries

Sources read for the locations and treacheries: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2024/05/09/battle-for-the-beacon/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300059:A:1` (recommended). The damage counts the enemies in the staging area when the Forced effect resolves; two Forced effects of the same moment (Deadly Defector's attack) are ordered by the first player (`rr.forced`). No source settles it.
- `300060:A:2` (recommended). The players pay the 2 resources from any pools, as they agree (`families/costs.ts`, group payment); once per phase for the card. Host of Rohan is an objective ally that enters on 3A under the first player's control (`300090:A:1`; span-settled). No source settles it.
- `300061:A:1` (researched). Each engagement of an Enraged Dunlending puts 1 damage on the Beacon, not only the first. VOP: "deals 1 damage to the Beacon when engaged".
- `300062:A:2` (researched). A Travel effect: the players travel there in either case; with the players in control it deals 2 damage to the Beacon. VOP reads it as a cost, with the same result.
- `300063:A:1` (researched). Only while Wooden Barricade is in the staging area (VOP agrees); the 1 progress on itself is placed directly and explores it at 3 as for any location (recommended; no source settles it).
- `300063:A:2`, `300064:A:3`, `300066:A:3`, `300067:A:2`, `300068:A:3`, `300069:A:2` (recommended). Each "Either ... or deal 1 damage to Erelas Beacon" is the defending player's choice (`rr.shadow-effects`). A first option the player cannot do in full is not offered: with fewer than 2 attachments, Wooden Barricade deals the damage; with no defending character (undefended), `300067:A:2` deals the damage. No source settles it.
- `300064:A:1` (recommended). No "Forced:" label, so it is mandatory: 1 damage for each canceled encounter card effect (When Revealed, Forced or Shadow), while Rocky Slope is in play in any zone. No source settles it.
- `300064:A:2` (span-settled). The first player discards all event cards from hand, none chosen.
- `300065:A:2` (researched). Returned from the discard pile to the staging area with no progress. VOP2: the Grassland is effectively permanent (one copy always stays).
- `300066:A:1` (researched). Each player declares at most 1 attack and at most 1 attacker in each phase: one character, one attack. VOP: "one character attacking and one attack defended".
- `300066:A:2` (researched). While Narrow Stair is the active location each player defends at most 1 attack in each phase; the others are undefended (`rr.step-6-4-2`), whoever the player chose. VOP.
- `300067:A:1` (recommended). Each player chooses for themselves; "4 different characters" is exactly 4, so a player with fewer than 4 deals the Beacon damage. No source settles it.
- `300068:A:2` (recommended). Only when the players control the beacon; the first player chooses (the line has no "each player"). Surge and Doomed 1 resolve as usual. No source settles it.
- `300069:A:1` (recommended). The first player chooses an enemy engaged with any player; with none returned the first player chooses between the damage and the surge. No source settles it.

### Quest cards

Sources read for the quest cards: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2024/05/09/battle-for-the-beacon/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300088:A:1` (researched). The Setup of the printed order; the Dunlendings stay in the staging area, not engaged (VOP).
- `300088:B:1` (span-settled). Once for each placement of progress, not for each token. A player with no ready character cannot exhaust one and deals the damage.
- `300088:B:2` (span-settled). Progress above 12 stays; the stage advances once the side quest shows Defend the Beacon (`Restrict advance`, as `300086:B:3`).
- `300089:A:1` (recommended). The progress tops Defend the Beacon up to X (the side quest keeps its progress when it flips, so it often holds X already); then the discard pile is shuffled in and each player in turn order discards from the top until an enemy, and adds that enemy to the staging area; a player with no enemy left adds none. No source settles it.
- `300089:B:2` (recommended). The damage is dealt before the advance check; a stage that advances with Beacon damage lethal loses first (the loss is checked after the Responses). No source settles it.
- `300089:B:3` (recommended). The trigger is the first player choosing the side quest as the current quest (`hrd.current-quest`), each time it is chosen, not the stage's reveal. No source settles it.
- `300089:B:4` (recommended). A constant, checked after every effect: it loses at once when a Response flips the side quest to Reclaim. No source settles it.
- `300090:A:1` (span-settled). The printed order: all progress comes off Defend the Beacon and it flips to Reclaim the Beacon (the Dunlendings control the beacon again), Host of Rohan enters play under the first player, the discard pile is shuffled in, each player adds an enemy as in `300089:A:1`.
- `300090:B:1` (span-settled). 2 added to the total Threat in the staging area for each damage on the Beacon (the same flag as `300048:A:1`, `moreStagingThreat`).
- `300090:B:2` (span-settled). Each engaged enemy makes an immediate attack against its player at the beginning of the combat phase; the normal attacks follow.
- `300090:B:3` (span-settled). Any character, any controller, any reason, a shadow discard included: 1 damage to the Beacon.
- `300090:B:4` (span-settled). At the end of the round: Dunlendings in control lose, players in control win.

## Table

Not yet built. The Words task cites each piece here with the line that creates it (`docs/agents/agent-brief.md`, Scenario procedure, The Table step). Planned: the Beacon's damage against its hit points as a goal dial that warms toward the loss (as Minas Tirith's "City" in `readouts/scenario-dials.ts`); a control mark (Dunlendings or players) on the side quest; the side quest's progress against its cap X; the Time counters of 2B on the existing Time dial. The Beacon, Host of Rohan and Reclaim the Beacon are cards in the staging area and need no piece.

## Engine notes

Not yet built: the beacon verbs, flags and hooks (`docs/agents/cycle-procedure.md`, Design of a new system). The Build task adds them in the family `eorl` and writes the design in `docs/architecture.md` when it lands.
