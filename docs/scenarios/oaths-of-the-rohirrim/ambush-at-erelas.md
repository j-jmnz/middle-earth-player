# Ambush at Erelas

Children of Eorl (`CoE`) part 1, standalone only, on Easy and Normal (QA1.1, EA1.1; difficulty level 5, `alep.difficulty-ambush-at-erelas`). Encounter sets Ambush at Erelas, Rohan Weather and Rohan Encampment (`alep.setup-ambush-at-erelas`). The rules the scenario owns are the loot piles and Looter X (`alep.loot-piles`, `alep.errata.lootpiles`, `alep.looter-x`); the box file (`docs/scenarios/oaths-of-the-rohirrim.md`) holds the keyword code and the Easy counts. Status words are those of `docs/scenarios/oaths-of-the-rohirrim.md`, Readings: `literal`, `span-settled`, `researched`, `recommended`. Each key is the scan-read ledger line (`data/printed/oaths-of-the-rohirrim.json`), `<code>:<side>:<n>`. The source names:

- ALEP = https://alongextendedparty.com/alep-errata-faq/ (the publisher's errata and FAQ: no item on this quest but the Loot Piles erratum; silent on Looter, the Ringleader, the stages and Easy)
- VOP = https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ (a fan review, not a ruling)

No official ruling and no community answer exists for any `recommended` line below (web searches of BoardGameGeek, the lotrlcg subreddit, the FFG and Hall of Beorn forums found none): the reason is the same for all of them.

## Data

- **Piles.** Stage 1A's Setup sets Brigand Ringleader (300047) aside and adds Plundered Goods (300048) to the staging area; the piles do both. "Each player searches the encounter deck for a different enemy and adds it to the staging area" is a record (the Setup step `eachPlayerAddsEnemy`), so the four Looter enemies (300049 to 300052) are dealt in the encounter pile with the whole set quantity (Normal 3, 3, 2, 3; Easy 1, 3, 2, 1), not staged: the DragnCards load list stages one of each, which is right for four players only.
- **Quest points.** The picture prints 0 quest points on stage 1B and none (a dash) on stage 2B (`.cache/pictures/5bf68a8a-53ee-492c-9a74-654391a9088a.B.png`, `34f9c6a0-3e6c-4ff6-9794-2d47ad3c9511.B.png`). Stage 1B has 0, so it is complete as soon as its restriction lifts (`rr.quest-advancement`); stage 2B has none and is left by its win line.
- **Side quests.** Exposed to the Elements (300030) and Stockpile Barricade (300058) are encounter side quests (quest points 5 and 6), so their Forced and constant lines hold while they are in play, in the staging area or as the current quest.

## Loot piles

Sources read: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ answers none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- **Pile cards** (`alep.loot-piles`, `alep.errata.lootpiles`; `span-settled`). A pile is a faceup pile of player cards under an enemy or objective, not in play and in no player's control; its cards are blank except for cost, sphere and card type. An enemy or objective with no card has a pile. The engine holds the pile as the cards stacked under the host (`loot` on the card, `owner` the seat it came from).
- **Cost, sphere, type** (`alep.loot-piles`; `span-settled`). Cost is the printed cost; a printed X cost counts 0 where a line takes the highest cost, and counts as one value of its own (X) where a line counts different costs (recommended; the engine already reads a printed X cost as 0, `10137:A:1`). Neutral counts as a sphere (recommended). The types are the player card types (ally, attachment, event, player side quest; a hero cannot be in a pile). No source settles it. No source settles it.
- **A card leaves a pile for its owner** (`alep.loot-piles`; recommended). A card added to a hand or discarded goes to its owner's hand or discard pile, the owner being the seat it came from (`owner`), whoever the holder engaged. Cards in a pile with no line that moves them stay. No source settles it. No source settles it.
- **The holder leaves play** (recommended). The pile stays under the enemy while Forced effects that hear it leave play resolve (Plundered Goods, 300048:A:2); the cards that remain are then discarded to their owners' discard piles. An enemy returned to the staging area has not left play: its pile stays and is filled again at its next engagement. No source settles it. No source settles it.
- **Short hand or deck** (box file, Vocabulary readings). A hand with no card gives none; a deck gives what it has.

## Readings

### Rohan Weather and Rohan Encampment

Sources read for the two Rohan cards: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300027:A:1` (literal). Each player with more than 2 allies discards 1 ally of their choice; with more than 5, 2 instead (not 1 and 2). The count is read as the effect resolves for that player.
- `300027:A:2` (recommended). "A character you control" is any hero or ally of the defending player, chosen by that player; an exhausted character may be chosen and the attack goes on. Basis: `rr.step-6-4-2`. No source settles it. No source settles it.
- `300028:A:1` (recommended). Each character (hero or ally, of any player) with more than 1 remaining hit point is picked before any damage; those take 1 damage; every other character is exhausted. A character whose damage was prevented or canceled was not damaged, so it is exhausted. Not taken: exhaust only characters with exactly 1 remaining hit point. Basis: `rr.damage`. No source settles it. No source settles it.
- `300028:A:2` (recommended). X is read once the attack has resolved: the defending character's remaining hit points less 1, 0 at the least. A defender destroyed by the attack, or no defender (an undefended attack), takes none. Basis: `rr.step-6-4-2`. No source settles it. No source settles it.
- `300029:A:1` (span-settled). The card counts as a Condition attachment with that text only while attached to a hero (`rr.attachment-cards`). The Forced effect exhausts the attached hero after any location is explored.
- `300029:A:2` (span-settled). "Attach to a ready hero without a copy of Tired and Hungry": the first player chooses the hero among those of every player (`rr.first-player`); one copy attaches. With no such hero the card gains surge (`rr.surge`).
- `300030:A:1` (recommended). A Forced effect of a side quest in play. Cards are discarded from the top of the encounter deck until a treachery is discarded, and that card is revealed (its When Revealed resolves; it is no shadow card). A deck that runs out has the discard pile shuffled into it and the discarding goes on once (`faq.last-encounter-card`); with no treachery in the deck or the discard pile nothing is found. Basis: `rr.step-3-4`. No source settles it. No source settles it.
- `300031:A:1` and `300032:A:2` (recommended). After the location leaves play as an explored location: cards are discarded from the encounter deck until a location (300031) or an enemy (300032) is discarded; that card is added to the staging area, not revealed (no When Revealed, no surge). The enemy does not engage and has no Looter until it engages a player. The deck is refilled from the discard pile as above. Not taken: reveal it. No source settles it. No source settles it.

### Enemies and the Ringleader

Sources read for the enemies and the Ringleader: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300047:A:1` (recommended). The cap is the flag `damageCap` 5 (`11177:A:4`): damage that would pass 5 this round is not dealt, and healing does not give the room back. VOP agrees with the cap. No source settles it. No source settles it.
- `300047:A:2` (recommended). At the end of the round, if Brigand Ringleader is engaged with a player, that player adds the top card of their deck to its loot pile (nothing with an empty deck), then heals 1 damage from the Ringleader for each different printed cost in the pile, the card just added counted. Not engaged: the effect has no player and does nothing. No source settles it. No source settles it.
- `300049:A:2` (recommended). X is the highest printed cost in the pile (an X cost counts 0; an empty pile gives 0). No source settles it. No source settles it.
- `300049:A:3` (recommended). "Your deck" is the defending player's: the top 2 cards (fewer from a short deck) go to the attacking enemy's pile. No draw. No source settles it. No source settles it.
- `300050:A:2` (literal). Every ally the attack damaged or destroyed is added to the Slaver's pile: an ally still in play leaves play into the pile, with its attachments discarded as for any card that leaves play; a destroyed ally is taken from its owner's discard pile. A hero is not added.
- `300050:A:3` (recommended). After the attack, the defending player deals X damage among the characters they control, divided as they choose, X the ally cards in the pile. It resolves after `300050:A:2`, which hears the damage during the attack, and the first player orders any two Forced effects of one moment (`rr.forced`). No source settles it. No source settles it.
- `300051:A:1` and `300051:A:2` (span-settled). Archery X is the number of different player card types in the pile (`alep.loot-piles`: type is kept); it is read at the archery step. A Bowman with an empty pile has Archery 0.
- `300051:A:3` (recommended). The attack deals damage when a defender takes at least 1 damage; the top card of the defending player's deck is then added to the attacking enemy's pile. No source settles it. No source settles it.
- `300052:A:2` (recommended). The pile cards are discarded to their owners' discard piles in place of the damage: no damage is dealt from that source, whatever its amount; with an empty pile the damage is taken. No source settles it. No source settles it.
- `300052:A:3` (span-settled). The additional attack is made against the same player, with the old shadow cards discarded first (`faq.additional-attacks`).

### Locations and treacheries

Sources read for the locations and treacheries: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300053:A:1` (span-settled). A Travel cost (`rr.travel`): each player chooses an enemy in play, engaged or staged (two players may choose the same one), and adds the top card of their deck to its pile. With no enemy in play a player cannot choose, so the cost cannot be paid and the players cannot travel there. When every player's deck is empty the cost cannot be paid either: "An ability's cost cannot be paid if the resolution of its effect does not have the potential to change the game state" (`rr.cost`, Rules Reference, a span; the rule is read at the whole group, so one player with an empty deck adds nothing and the others still pay). Not taken: travel with no effect (the cost is not optional); paying by adding nothing.
- `300053:A:2` (literal). The defending player raises their threat by 1 for each card in the attacking enemy's pile.
- `300054:A:1` (recommended). A Travel cost: the discard pile is shuffled into the deck, cards are discarded until an enemy is discarded, and that enemy is put into play engaged with the first player, who is engaged by it, so Looter resolves (`alep.looter-x`; box file, Vocabulary). With no enemy found nothing is put into play and the cost is paid. No source settles it. No source settles it.
- `300054:A:2` (recommended). X is the number of different spheres in the pile. No source settles it. No source settles it.
- `300055:A:1` (span-settled). A Travel cost (`rr.travel`): the first player chooses an enemy engaged with any player and returns it to the staging area; with none engaged the cost cannot be paid. The enemy stays in play with its pile; Plundered Goods does not hear it.
- `300055:A:2` (literal). After the attack, even if it destroyed the defender, a non-unique attacking enemy returns to the staging area.
- `300056:A:1` (recommended). The engaged enemy of any player with the highest engagement cost returns to the staging area (a tie: the first player chooses); with none returned the card gains surge. No source settles it. No source settles it.
- `300056:A:2` (span-settled). The enemy engages the next player, which resolves its Looter, then makes an immediate attack; with one player there is no next player and no attack (`faq.next-player`).
- `300057:A:1` (literal). The card counts as a Condition attachment only while attached to an enemy; the bonus is 1 Threat and 1 Attack for each attachment card in the attached enemy's pile.
- `300057:A:2` (recommended). It attaches to the enemy in play with the highest engagement cost, staged or engaged (a tie: the first player chooses). Then each player adds one Item attachment they control, in play, to that enemy's pile, if able; the Item leaves play with its own attachments discarded. With no enemy in play the card gains surge. No source settles it. No source settles it.
- `300058:A:2` (literal). Each enemy gets +1 Defense for each attachment card in its own pile, while the side quest is in play.
- `300058:A:3` (recommended). "Resolving the looter keyword" ends with the placing of the cards, even when nothing is placed. If that enemy's pile then holds no attachment, it makes an immediate attack against the player it engaged (a shadow card dealt). No source settles it. No source settles it.

### Plundered Goods

Sources read for Plundered Goods: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300048:A:1` (span-settled). While Plundered Goods is in the staging area, the total Threat there rises by 1 for each card in its own pile.
- `300048:A:2` (recommended). When an enemy leaves play (destroyed, or removed by an effect; not returned to the staging area), the first player chooses 1 card of that enemy's pile for Plundered Goods' pile, then another for its owner's hand; the rest are discarded. With 1 card it goes to Plundered Goods; with none nothing happens. A Brigand Ringleader that leaves play ends the game first (`300087:B:3`). VOP agrees on the effect and is silent on who chooses; the loot cards have no controller. No source settles it. No source settles it.

### Quest cards

Sources read for the quest cards: agent recommendation. https://alongextendedparty.com/alep-errata-faq/ and https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ answer none of the recommended readings below; BGG, the lotrlcg subreddit and the FFG and Hall of Beorn forums hold no answer either, so no source settles them.

- `300086:A:1` (span-settled). Setup, in order: the Ringleader is set aside, Plundered Goods is added to the staging area, each player searches the encounter deck for an enemy of a title no other player took, and adds it to the staging area (not engaged: no Looter), and the encounter deck is shuffled. A search that finds a card is mandatory. The enemies engage by the engagement checks.
- `300086:B:1` (literal). After any enemy is destroyed, 1 resource token goes on this stage, and the stage then advances if it is allowed to.
- `300086:B:2` (recommended). An Encounter Action: the player removes 5 progress from this stage (it needs 5 there), chooses a card in any loot pile and it is discarded to its owner's discard pile. "Limit once per round per player" is read with `rr.limits`: each player has one use a round. No source settles it. No source settles it.
- `300086:B:3` (span-settled). The stage has 0 quest points (Data), so it advances as soon as it holds 1 + 2 per player tokens, by `rr.quest-advancement`; progress on it only pays for the Action. Basis: https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ ("no quest points", advances after players kill 1 + 2 per player enemies).
- `300087:A:1` (recommended). The current phase ends when the rest of the card has resolved (angmar `EndPhase`); the stage may be reached in the combat phase (the token of the last enemy needed), so the attacks left in it are not made. The Ringleader is added to the staging area and engages by the engagement checks of a later step. Each player with no engaged enemy searches the encounter deck and discard pile for an enemy of their choice (none is required if there is none) and puts it into play engaged with them, so its Looter resolves; the deck is then shuffled. Basis: VOP agrees in outline. No source settles it. No source settles it.
- `300087:B:1` (literal). The stage's Forced effect is active from the flip: it hears enemies that enter play afterward, not the Ringleader and the enemies of its own A side. An enemy that enters the staging area makes its engagement checks at once, as an ambush enemy does (`dwd.ambush`); an enemy put into play engaged has nothing to check. Read: VOP (immediate checks).
- `300087:B:2` (researched). A Planning Action: the players remove 5 progress from this stage (they need 5 there), choose a card in any loot pile, and its owner may discard it or play it for no cost; a card with no legal play is discarded. "Limit four times per round for the group" counts uses by all players. A card played from the pile has its printed text again. Read: https://visionofthepalantir.com/2023/12/29/ambush-at-erelas/ ("the removal becomes a Planning action and the removed cards can be played at no cost").
- `300087:B:3` (recommended). The players win the game as soon as Brigand Ringleader is defeated (destroyed), before Plundered Goods hears it. No source settles it. No source settles it.

## Table

Each piece a record creates, with the line that creates it (`docs/agents/agent-brief.md`, Scenario procedure, The Table step). The engine decides each number; the table only says it. Not tracked on a phone or tablet.

- **Loot pile** (`300048:A:1`, `300048:A:2`, `300050:A:2`, `300053:A:1`, `300057:A:2`, `300086:B:2`, `300087:B:2`; `alep.loot-piles`, `alep.errata.lootpiles`): the faceup player cards under an enemy or objective, out of play. The host wears a pill "3 loot" (screen reader: "3 cards in its loot pile") and the cards are drawn under it as an attachment is, in every zone the host can be in (staging area, engaged); in the staging row a pile is one counted peek (`stacksUnder`). A long press on the host or on a pile card lists the pile, each card with "In <host>'s loot pile" and, two-handed, "Player 2's card". The pile has no limit, so no warning; it has no dial. Code `src/play/readouts/eorl/erelas.ts`, `erelas-words.ts`; hooks in `store/selectors.ts`, `cards/card-effects.ts`, `cards/table-preview.ts`. No new widget: the peek is the attachment's.
- **Owner on a pick that spans seats** (`300048:A:2`, `300086:B:2`, `300087:B:2`): each row of a pick of a pile card reads "Gandalf's Staff · in Pillaging Swordsman's loot pile · Player 2's card" (`src/play/readouts/eorl/loot-rows.ts`); solo the owner is left out. The Pick and Choose sentences name their number, side and owner (`src/play/words/asks/ambush-at-erelas.ts`, the Looter lines and both Travel costs `owned` where each player chooses).
- **Stage 1B tokens** (`300086:B:1`, `300086:B:3`; `rr.quest-advancement`): a goal dial "Tokens" in the top bar reads the resource tokens on the stage against 1 + 2 for each player (3 solo), the number read from the record's `tokens` condition; a goal never warms (more tokens is the way on). Shown on side B only; one stage for all seats, so no held dial for each seat. Test id `erelas-tokens`.
- **Setup lines that add no piece** (`300086:A:1`, `141085:A:1`): the Setup sets the Ringleader aside and adds Plundered Goods and one searched enemy for each player to the staging area, which the pile and the staging row already draw; The One Ring's Setup attaches it to the Ring-bearer, an attachment. Neither creates a tracker, a zone or a held card of its own.
- Test: `src/play/scenarios/ambush-at-erelas-table.test.ts`; screen moments: `test/scenarios/ambush-at-erelas/screens.ts`.

## Engine notes

Not yet built: the verbs and amounts of the loot system, the triggers, the cost hooks and the records (`docs/agents/cycle-procedure.md`, Design of a new system). The Build task adds them in the family `eorl` and writes the design in `docs/architecture.md` when it lands.
