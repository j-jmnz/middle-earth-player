# Secrets of the Old Forest

Part 3 of Fell Summer (`docs/scenarios/fell-summer.md`). Code: `src/rules/families/fellsummer/oldforest/`, `src/effects/authored/fell-summer/secrets-of-the-old-forest.ts`.

## How the scenario plays

The Living Woods (307081:A:1) gives every location of the Secrets of the Old Forest set the enemy type. In the staging area it is a location (Threat, travel, its end-of-round Forced effect). A player can engage it: it leaves the staging area, gets shadow cards and attacks. Damage on it is placed as progress. Its quest points stand for hit points, but it has no printed hit points. Explored non-unique active locations go under Grey Lady Poplar. At stage 3 she is the active location, is considered engaged with each player and has the text of each Forest card attached to her.

## Readings of the Old Forest

Sources, short: FAQ-A is https://alongextendedparty.com/alep-errata-faq/, FAQ-S is https://alongextendedparty.com/semi-official-errata-faq-1-10/. For a `recommended` reading with no other source, FAQ-A, https://alongextendedparty.com/2024/03/01/the-shires-reckoning-is-now-available/ and https://hallofbeorn.com/LotR/Scenarios/Secrets-of-the-Old-Forest were read and none rules on it; BoardGameGeek and reddit gave nothing or refused access.

1. A location with the enemy type has both types: a search or an effect for either one reaches it, out of play too (`rr.card-types`). `span-settled`.
2. It can be engaged optionally; an engaged one is out of the staging area (no Threat there, not a travel target) and attacks in combat (`rr.engaged`, `rr.optional-engagement`). `span-settled`.
3. Damage on it is progress; full progress explores it (`rr.explored`). `span-settled`.
4. Explored by damage it is also a destroyed enemy, so both kinds of response fire; explored by progress it is not destroyed. The first half: FAQ-A ("hit points for the purpose of defeating/exploring them"), `researched`. The second half: agent recommendation.
5. It has no printed hit points, and its current hit points read its quest points, less its progress for "remaining". FAQ-A, `researched`.
6. The Living Woods adds the found location without revealing it, and counts only staging locations after an active one is explored (307081:A:2). `span-settled`.
7. At Setup each player chooses a non-unique location from the encounter deck with a title no one chose this way (307103:A:1, `rr.search`). Agent recommendation.
8. "Travel if able": only a staging location that can become active (`rr.travel`). `span-settled`.
9. Attaching an explored location to Poplar replaces its discard; its own attachments are discarded (307103:B:2). `span-settled`.
10. "End the current phase" ends it once the effect has resolved (`docs/scenarios/angmar-awakened/the-weather-hills.md`, reading 8). `researched`.
11. A location put into play engaged at stage 2 is not revealed: no When Revealed (307104:A:1). FAQ-S (FFG FAQ 1.22), `researched`.
12. The considered-engaged active location stays active and attacks the first player (stage 2) or each player in turn, one shadow card for each attack (stage 3). FAQ-S (FAQ 1.50), `researched`.
13. Poplar becomes the active location without travel; a current active location returns to the staging area (307105:A:1). Agent recommendation.
14. Each attached copy gives Poplar its own instance of the text (307080:A:2); shadow text is not ability text. Agent recommendation.
15. She cannot be targeted or damaged by player cards; attacks and questing place progress on her (`faq.immune-expanded`). `span-settled`.
16. "Non-active location" includes engaged ones; with none the card is discarded (307092:A:3, 307095:A:3). `span-settled`.
17. Old Man Willow's held allies leave play facedown under him; a player with no ally does nothing; it fires on every way of entering play (307083:A:1). Agent recommendation.
18. The allies return when he is explored, and go to their owners' discard piles when he leaves play another way (307083:A:2). An ally no player owns returns to the first player. Agent recommendation.
19. Farmer Maggot's control follows the first player token (`docs/scenarios/angmar-awakened/intruders-in-chetwood.md`, reading 22). `span-settled`.
20. Old Tom Bombadil's 10 progress goes on one card and the excess is lost (307091:A:2). `span-settled`.
21. Song of Sleep goes to any hero of the first player and takes him from the quest if he is committed (307094:A:2). Agent recommendation.
22. "Each location engaged with you" counts the considered-engaged ones too (307086:A:2). `span-settled`.
23. "Forced: When this location attacks" fires as the attack starts, also for an immediate attack (`rr.step-6-4b`). `span-settled`.
24. Willow Scion has the wording of its erratum (`alep.errata.307090`). `researched`, FAQ-A.
