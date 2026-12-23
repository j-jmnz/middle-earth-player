# Pies for the Party

Fell Summer, part 1 (The Shire's Reckoning; `alep.setup-pies-for-the-party`): the Pies for the Party, Distractions and Ruffians sets and the two stages 307097 and 307098, neither with quest points. Code: `src/catalog/families/fellsummer/pies.ts`, `src/rules/families/fellsummer/pies/`, records `src/effects/authored/fell-summer/pies-for-the-party.ts`; the shared sets are in the cycle's shared files (`docs/scenarios/fell-summer.md`).

## Food tokens

Each player controls one Food objective; its resource tokens are the Food. Every discard of one goes through `loseFood`: Protector of the Pies may take it on its hero, the Food's Forced effect hears it (the last one eliminates its controller), and in stage 2B it loses the game at once. Stage 1B lasts 5 rounds (Time 5); at the start of round 6 stage 2 refills every Food to 5 tokens, one token and one reveal at a time, and the players win at the end of that round.

## Readings

`literal` readings follow the card. URLs read for every recommended reading: https://alongextendedparty.com/alep-errata-faq/, https://alongextendedparty.com/2024/03/01/the-shires-reckoning-is-now-available/, https://hallofbeorn.com/LotR/Scenarios/Pies-for-the-Party (no ruling or thread; BoardGameGeek and reddit not reachable).

1. "Remove 1 resource token" (Westfarthing Rascals, Hankering Hobbit) is a discard: it is heard by the Food's Forced effect, eliminates, loses stage 2B, and Protector replaces it. Alternative: it takes a token silently. Recommended.
2. Westfarthing Rascals replaces only damage the attack would really deal: 1 token for each attack, "you" the engaged player (`rr.replacement-effects`, `rr.step-6-4-3`; 1 per attack with several defenders is recommended).
3. An eliminated player's cards follow `rr.player-elimination`: the Food objective goes to the encounter discard pile (where 307098:A:1 can shuffle it in as a dead objective); elimination is immediate (`rr.player-elimination`, `faq.first-player-elimination`). Span-settled.
4. A Food token is still discarded when its Forced effect can do nothing (`rr.effects`). Span-settled.
5. Protector of the Pies replaces the discard, mandatory, "remove" included (`rr.replacement-effects`). Recommended.
6. Protector discards the restricted attachments already on the hero; the first player breaks a tie, none anywhere included (`rr.first-player`; `rr.restricted` covers only the limit). The publisher's `alep.faq-305145` discards the restricted attachments a card holds when it gains "Cannot have restricted attachments". Recommended, with that publisher's source.
7. East Road Toll: each player chooses a hero with a resource or their Food (with no resource on a hero, the Food is taken with no question). The Road Travel effect ignored is The East Road's (the only Road with a Travel effect dealt here). Literal.
8. Setup takes a random Food by the game seed, no two alike; Rascals is engaged without an attack. Span-settled (card text).
9. A tie in questing is neither success nor failure (`rr.step-3-4`). Span-settled.
10. The first player discards any encounter card from the staging area in stage 1B (`rr.first-player`, `rr.immune`); a side quest goes to the discard pile, its Victory unused: only an enemy or a location goes to the victory display (`rr.victory`, `ltp.victory-x`), and none dealt here prints Victory. Span-settled.
11. Stage 1B advances at the start of the next round, not at the last counter (`mec108.time-x`; the card wins on the moment). Span-settled.
12. Stage 2A's loop is inside When Revealed, each reveal resolved in full; the first player breaks a tie for fewest (`rr.first-player`, `rr.reveal`). Span-settled.
13. The Party Tree becomes active without travel; the old active location returns to staging (`rr.active-location`). Span-settled.
14. In stage 2B every discard of a Food token loses, at once, and a discard Protector replaces is none. Recommended.
15. Characters attacking Tattling Took, Bywater Burglar and Hankering Hobbit use the named value instead of Attack: no Attack bonuses; printed hit points with no damage taken off (`rr.printed`, `rr.modifiers`). Span-settled.
16. Hankering Hobbit's attack is immediate, with a shadow card, against the first player; "that player" is the first player (`faq.enemy-attacks-outside-combat`, `rr.defending-player`). Span-settled.
17. Waymeet Market: the players choose or nobody (the first player has the last word) and tokens move with the card (`rr.may`); a lone player decides before seeing the card. Recommended.
18. The Party Tree's Hungry cost applies while it is in play, from stage 2; enemies engage at the next check (`rr.engagement-check`). Span-settled.
19. The East Road can be traveled to with no Hungry enemy engaged (`rr.travel`). Span-settled.
20. The East Road's additional attack is dealt a new shadow card, the earlier ones discarded first (`faq.additional-attacks`). Span-settled.
21. Protector of the Pies on a hero is a card of the scenario, not "an attachment you control" for Bywater Burglar's shadow (`rr.ownership-and-control`). Span-settled.

## Table

Code: `src/play/readouts/fell-summer/pies.ts`, words `src/play/words/fell-summer/pies-table.ts` and `src/play/words/asks/pies-for-the-party.ts`; test `src/play/scenarios/pies-for-the-party-table.test.ts`; moments `test/scenarios/pies-for-the-party/screens.ts`. Each piece is empty in another scenario. The engine decides every number: a cost is found by running its Food funnel on a copy of the table.

- **Food on the seat's threat dial** (307097:A:1, 307052:A:2 to 307056:A:2, 307098:B:2): each living seat's mark says its Food tokens ("Food 3", "P2 · Food 3"), near at 2, critical at 1. Once stage 2B loses on any discard, a mark is near, and critical at 1 token or while a pending effect takes Food from that seat. The Food objective itself lies in the seat's play area with its tokens.
- **Time dial** (307097:B:1, 307097:B:4): "Time" counts stage 1B's counters and never warns; from 2 its note says stage 2 is near.
- **The attack's stat** (307057:A:1, 307058:A:1, 307059:A:1): the attackers sheet says which stat counts before attackers are chosen, its rows show that stat, and the dock counts under its icon.
- **Food in place of damage** (307051:A:2): a row of the defense sheet and the dock say 1 Food token (or Protector of the Pies) in place of the damage; Hankering Hobbit's attack says its token besides the damage (307059:A:2). A row arms when the token is the last one or the game is lost.
- **Choices** (307057:A:3, 307058:A:3, 307062:A:1, 307062:A:2): a Food row says what the Food holds, or the hero Protector of the Pies damages, and arms on the last token or in stage 2B; the 5 threat row arms when it eliminates.
- **Questions over players** (307098:A:1, 307060:A:2): the refill tie and Waymeet Market's exchange name each player and Food.

The Party Tree as the active location and Protector of the Pies under its hero are drawn as any location and attachment; no zone, pile or limit is added for them.
