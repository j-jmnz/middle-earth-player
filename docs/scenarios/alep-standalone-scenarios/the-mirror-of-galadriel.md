# The Mirror of Galadriel

## Encounter readings (agent recommendation; no source settles them)

- Fall Back! (505054:A:2): "only 1 copy per explored location" is a limit of each location. The first copy marks the explored location until the end of the phase (verb `MarkSubject`); the other copies see the mark.
- The One Ring (505044:A:3): the numbers a hero prints are the literal amounts of its own effect records. The Ring-lord player chooses one of them when the Ring attaches; every amount of that value in the hero's records is read as twice itself while the Ring lies on the hero. A hero with one number has it chosen. Attributes are never offered.
- The Boss (506071:B:1): the seed chooses the Suspect. It loses "Cannot have attachments" while The Boss is in play.
- Wraiths from the North (506083:A:1): each placed card is an Undead enemy with 1 Threat, 1 Attack, 1 Defense and 1 hit point, engaged with its player until it leaves play.
- Shoddy Defenses (506082:A:1): when players tie for the most attachments, the first of them in turn order from the player who revealed the card chooses. The surge is read before any choice.
- Oatbarton Gate (506073:A:1): the Pick of an engaged enemy is its Travel cost (rr.travel): a player with no enemy engaged cannot travel there (the literal line). The enemy that returns is considered engaged with the traveler until the end of the round.
- Take It Gandalf! (506072:B:1): the Villain objective that Setup flipped into the staging area runs instead of the reveal of the set-aside Villain; The One Ring stays on Gandalf, Corrupted side up.

## Mirror log and boon readings (agent recommendation; no source settles them)

- Boon copies: stage 1B (505005 B:1) sets aside every copy of the 15 boons, Set 2 included. Boons are never dealt otherwise.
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

## Rulings of the Tests task (researched, none settled by a source)

Sources read for the four points below: the ALeP errata and FAQ page (https://alongextendedparty.com/alep-errata-faq/, no entry for them), and a web search of BoardGameGeek, the lotrlcg subreddit and the ALeP site (no thread on them). The local rules text of `rr.cost`, `rr.travel`, `rr.then` and `ats.prowl` (data/rules/entries.json) is the nearest authority. Status `recommended` for each.

- East Farthing (506078:A:1), a hand of fewer than 2 cards: the Travel cost "Discard 2 random cards from your hand" is paid in full (`rr.cost`, `rr.travel`), so the traveler cannot travel there. The engine already reads the first player's discard of The East Bight (01094:A:1) the same way. The search that follows is optional.
- Corsairs from the West (506086:A:1): the player moves the token of each hero to an enemy they choose for that hero; the heroes may send theirs to different enemies or to the same one. The words "from each hero ... to an enemy" name no limit of one enemy.
- One Ring to Rule Them All (505058:A:2): the parenthesis "any character they control instead" replaces the whole choice ("the deserter character they control with the highest Attack"), so with no deserter the revealer chooses any character they control, whatever its Attack.
- Clouds Over Pelennor (505053:A:2): the players as a group discard X resources, or as many as they hold when they hold fewer (the Prowl discard of `ats.prowl` reads "or as many as they can"); each player decides for their own heroes, in turn order. No resources are discarded only when X is 0 or no hero holds one, which is when the card gains surge.
