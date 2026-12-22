# Sundown on the Shire

Scenario `sundown-on-the-shire` of The Fell Summer (cards 307063 to 307079 and 307099 to 307102). Each row is a card, then a reading. Marks are those of `.claude/rules/authority.md` (Open points). `data/rules/entries.json` holds the cited spans. Rows that `docs/brief.md` (Considered to be engaged) settles are not repeated.

## Chickens

| Card | Reading | Mark and source |
| --- | --- | --- |
| 307071 Duchess | She counts as an attachment as well as an objective, so It Ate What? can discard her (she has no printed cost). She leaves play with her hero. | researched: FFG FAQ 1.23, "any objective card that attaches to another card is treated as an attachment", https://alongextendedparty.com/semi-official-errata-faq-1-10/; `rr.attachment-cards` |
| 307071 Duchess | She goes only to a hero who can take a restricted attachment if there is one; else `rr.restricted` discards. | recommended: `rr.restricted` |
| 307099 1A | A trade with another player is offered to the acting player; the table agrees when it chooses it. | recommended: "may trade" |
| 307069 Fowl | A Chicken is a legal "character you control". | literal |
| 307073 Hungry Wolf | All damage of its attack that would reach a character of the defending player goes on that player's Chicken; excess is lost; with Duchess it goes to her hero. | recommended: card text, `rr.step-6-4-3`; no ruling at https://alongextendedparty.com/alep-errata-faq/ or https://hallofbeorn.com/LotR/Scenarios/Sundown-on-the-Shire |

## Wolf deck and stages

| Card | Reading | Mark and source |
| --- | --- | --- |
| 307075, 307102 4B | A card revealed from the Wolf deck is revealed, but not "from the encounter deck". | recommended: `alep.wolf-deck` (a separate deck); no ruling at https://hallofbeorn.com/LotR/Details/Night-TSR |
| 307066 Sunset | Each player does steps 1 to 3 in turn, in player order. | recommended: "Each player must:" |
| 307074 'Short' Conversation | Both "If" sentences are read once, at the reveal: a Sunset this card flips to Night does not also give surge and the victory display. | recommended: agent recommendation, as `docs/scenarios/the-ring-maker/into-fangorn.md` (903009:A:1) |
| 307075 Sundown on the Shire | "You" is every player: every reveal of the phase comes from the Wolf deck, as with the same words on 307102 4B. | recommended: agent recommendation |
| 307077 Sly Fox | The first player is offered only an option that can change the game: a ready character to exhaust, a Chicken to damage. A Chicken is a character. | literal: `rr.effects` |
| 307079 Fowl Attention | Packleader is not a choice: he is only considered engaged and cannot be returned. "If no attack was made this way" counts this effect's attacks. | recommended: `rr.move`, 307063 "Cannot leave the staging area" |
| 307101 3A | Packleader makes no end-of-quest-phase attack in the round he arrives. | researched: `alep.errata.307101`, https://alongextendedparty.com/alep-errata-faq/ |

## Table

Code: `src/play/readouts/fell-summer/sundown.ts`, `sundown-words.ts`, `words/asks/sundown-on-the-shire.ts`, `words/fell-summer/sundown.ts`; test `src/play/scenarios/sundown-on-the-shire-table.test.ts`; moments `test/scenarios/sundown-on-the-shire/screens.ts`.

| Piece | On the table | Lines |
| --- | --- | --- |
| Time objective | The **Time dial**: the face in play (Morning, Midday, Sunset, Night) and its resource tokens, toward 3 on Midday and Sunset. Morning and Night count nothing: the disc says "Morn" or "Night" and the label is "Time". At 2 on Sunset it warms and says the next token brings Night; on stage 1B it is critical, since Night loses. A tap shows the card. | 307065:A:2, 307065:B:1, 307066:A:1, 307099:B:2 |
| Packleader's hunt | The **Hunt dial** while he is in the staging area: progress placed on the main quest this quest phase against 5 per player; a goal dial. The note says when he arrived this phase, in a panel a tap opens. In the quest phase the quest readout also says the progress he needs. | 307063:A:3, 307101:A:1 |
| Reveals from the Wolf deck | The **Reveals dial** ("Wolf", with the cards left) while the table holds the replacement: until the end of the phase (307075) or on stage 4B. | 307075:A:1, 307102:B:1 |
| Wolf deck and discard pile | The second slot's two piles (`docs/design-system-table.md`, Piles): the deck under "Wolves"; only the discard pile opens a list. | 307099:A:1 |
| Chickens | Objective allies in their controller's play area; Duchess lies under the hero she is attached to. | 307071:A:1, 307099:A:1 |
| Considered engaged | Packleader wears the chip "Engaged P1" for the first player, Bloodfeather "Engaged · All" (solo "Engaged"); the empty engagement area names them. | 307072:A:1, 307101:B:1 |
| Picks across seats | Each row names its player ("Scout Wolf · engaged with Player 1"). | 307077:A:2, 307079:A:1 |

A row whose damage destroys a Chicken, or the hero under Duchess, or that discards Duchess, arms a second tap that names what the stage does (the loss on 1B and 2B, 3 threat on 3B).
