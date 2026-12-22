# Strange News in Bree

## Readings

Card text is `data/printed/fell-summer.json`. Sources: E https://alongextendedparty.com/alep-errata-faq/ ; F https://alongextendedparty.com/semi-official-errata-faq-1-10/ ; P https://alongextendedparty.com/2025/01/15/strange-news-in-bree/ ; C https://public-api.wordpress.com/rest/v1.1/sites/alongextendedparty.com/comments/ ; H https://hallofbeorn.com/LotR/Scenarios/Strange-News-in-Bree . E, F, P, C and H were read for every point below.

### Control the Town and Bree Crowd

- 308023:A:2 flips as soon as the count is 0, also inside another effect: at stage 3A the removal flips the Town before Tribute to Gaur is added. The rest of a removal is lost. Waiting would leave Bree in control with the Town locked, and stage 3 would be won at once. (recommended, rr.forced, 308036:A:1, 308036:B:3; agent recommendation: no source settles it).
- 308023:A:1: the cap of 10 is the Bree side only; progress over it is lost (span-settled, rr.cannot). Setup places 6 once; a later flip to this side places 6, to the Wolf-cult side 4.
- 308023:B:1 has no quest points: it can be the current quest and is never defeated (span-settled).
- 308023:B:2 costs each player 1 threat once for each removal that asks for more progress than the quest holds, player cards included (span-settled, literal). An effect that moves progress off it is a removal (recommended; agent recommendation: no source settles it).
- 308023:B:3 is optional. It is not offered while the Town cannot be flipped: progress stays and accumulates (recommended, rr.cannot; agent recommendation: no source settles it).
- 308022:B:2: Bree Crowd follows the rule of `docs/brief.md` (Considered to be engaged).
- 308022:A:1, 308019:A:1: with "-" defense or hit points, Bree Crowd and Orc-eyes never take damage (recommended, rr.hit-points; agent recommendation: no source settles it).

### Scheme quests and allies

- 308012:A:1: one printed ally for each player; the first player picks among a tie; a cost of X or none counts 0 (span-settled, rr.first-player, rr.the-letter-x). The ally leaves the quest and engages its controller for real, and stays ready or exhausted as it was (alep.turncoat-characters, rr.ownership-and-control).
- 308012:A:3: Web of Lies goes to the victory display and counts as a defeated Scheme; turned allies stay turned.
- 308013:A:1: the player who played the card chooses, after the play: raise threat by 1, or spend 1 more resource that could pay the card, offered only when a hero has it (recommended; agent recommendation: no source settles it).
- 308014:A:2: the ally's controller chooses each time; an ally with 0 willpower may take the -1 (recommended; agent recommendation: no source settles it).
- 308017:A:1: the cards under the quest are faceup, and X reads their printed cost (recommended, rr.the-letter-x; agent recommendation: no source settles it).
- 308019:A:2: combat damage of Orc-eyes on a printed ally that would destroy it turns it instead, objective-allies too; damage from a shadow effect destroys as usual (recommended for the second part; agent recommendation: no source settles it).

### Wolfsbane Jack

- 308020:A:2: each time the quest is chosen as the current quest; the engaged player, or the first player, resolves each Last Gasp.
- 308020:B:3 with turncoat: a turned Jack who leaves play loses the game. "Players lose the game" text cannot be modified by any card effect, and the answer extends it to every such case; this holds for every card with that text (researched, alep.faq-307014, https://alongextendedparty.com/alep-errata-faq/).

### Other cards

- 308021:A:2: each player takes a Wolf-cult enemy of a different title from the others (recommended; agent recommendation: no source settles it).
- 308026:A:3, 308029:A:3, 308033:A:1: an "either" option that can be done in full is taken over one that cannot (researched, FAQ 1.44, https://alongextendedparty.com/semi-official-errata-faq-1-10/). The Town removal of 308029:A:3 needs 2 progress.
- 308029:A:2: travel needs one side quest with at least 2 progress (span-settled, rr.travel).
- 308027:A:2: every player pays 1, or nobody travels.
- 308027:A:1, 308028:A:1: the Response is not offered when the progress can go nowhere (rr.triggered-ability).
- 308028:A:1, 308030:A:3: the progress goes on an active location first, and only the excess on Control the Town: neither line prints "(bypassing any active location)" as 308026:A:1 and 308027:A:1 do (span-settled, mec108.side-quests-in-play, faq.legolas-active-location).
- 308013:A:1: a card played from the discard pile or a deck does not trigger it ("from their hand").
- 308015:A:1: each player raises their threat by their own discard; an empty deck stops nothing for the others.
- 308024:A:2: the enemy option needs a Wolf-cult enemy that can take damage (FAQ 1.44).
- 308032:A:1: each player triggers the Last Gasp of each engaged Wolf-cult enemy, in the order they choose; a triggered effect that changes nothing still counts, so no surge.
- 308032:A:2: +3 Attack in all with the Wolf-cult in control, not +4 (recommended; agent recommendation: no source settles it).
- 308035:A:1: each player chooses their own option.
- 308036:B:2: a turned non-unique ally is an enemy and counts; when the encounter deck runs out, shuffle the discard pile back and go on (researched, https://alongextendedparty.com/semi-official-errata-faq-1-10/).

## Table

Code: `src/play/readouts/fell-summer/bree.ts`, `src/play/words/fell-summer/bree-table.ts`; test `src/play/scenarios/strange-news-in-bree-table.test.ts`; moments `test/scenarios/strange-news-in-bree/screens.ts`.

- Control the Town (308023:A:1 to B:3, 308020:A:1): the card shows its side and its progress. One dial after the seat dials, test id `bree-town`, is labelled "Bree" or "Wolf-cult" and counts the progress against 10. It is a goal dial while no warning is due, since 10 is Bree's cap and the Wolf-cult's way back, never a loss. It warns on the Bree side at 3 or less, since the card flips at 0, and always on the Wolf-cult side. A tap opens its panel: the warning, then what 10, 0 and Tribute to Gaur do, and Show the card.
- Schemes (308034:A:1, 308034:B:1, 308035:B:2): a dial `bree-schemes` on stages 1 and 2 counts the Scheme side quests in the victory display against 3; its note says how many cards are left in the Scheme Deck. A tap opens the victory display. The deck is not drawn as a pile, and it has no discard pile.
- Thieves in the Night (308017:A:1, 308017:A:2): the quest wears the "held" pill; its preview names each card and, two-handed, its owner.
- Turned allies (308012:A:1, 308019:A:2, alep.turncoat-characters): the "Turncoat" pill, and a preview that says whom it fights. A turned Wolfsbane Jack's preview keeps the loss (308020:B:3).
- Bree Crowd (308022:B:2) wears the considered-engaged chip for each player at 35 threat or more. Orc-eyes on stage 3 (308036:B:1) says it in the preview, as other enemies considered engaged with each player do. No dial for them.
