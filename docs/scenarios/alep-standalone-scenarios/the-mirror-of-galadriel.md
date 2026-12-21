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
- Easy mode is the app's Easy difficulty (`state.mirror.easy`) or the 506068 flag. In Easy mode each player may earn a random Tier 1 boon at 505005 B:1. The Setup attach of 506068 in an Easy game is not wired.
- The briefing control starts from the newest finished offline game of the same player seat and Villain. An online game writes no log, so an online player sets the control by hand. An older app is refused (`mirror=1`, update needed).
- 506079: the number of ready attachments is read before they exhaust.
- "Unearned boons" (506078, 506080) are set-aside copies whose code is not in the searcher's log. Both searches may also take a deck-legal ally from the collection.
- The Retreat Response window runs in a frame (verb flag `runsInFrame`).
- A group spend whose actor is eliminated asks the first player to choose.
- Gandalf (506087 B:2) is open: the play-or-discard of each deck top needs a villain-bound, unlimited `PlayFromDeckTop` that takes any hero's icons, a sweep that discards a unique top card with a copy in play, a forced play of allies and attachments, and turncoat on allies played this way. The hero permission in `src/rules/player/deck-play.ts` is once per phase and per hero.
