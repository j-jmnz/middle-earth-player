# Fangs in the Dark

Readings of the scenario's own cards (`fangs-in-the-dark`); what the cycle's scenarios share is in `docs/scenarios/fell-summer.md`. The rules are the sheet's spans `alep.bree-landers-deck`, `alep.bree-landers-player` and `alep.previous-player`. Readings not listed are literal.

Marks: `span-settled` names the span or rule; `recommended` is the agent's recommendation, made after the sources below named no answer. Sources of the `recommended` rows: E https://alongextendedparty.com/alep-errata-faq/ , F https://alongextendedparty.com/semi-official-errata-faq-1-10/ , P https://alongextendedparty.com/2025/07/01/fangs-in-the-dark-is-now-available/ and https://alongextendedparty.com/2025/06/11/fangs-in-the-dark/ , C https://public-api.wordpress.com/rest/v1.1/sites/alongextendedparty.com/comments/ , H https://hallofbeorn.com/LotR/Scenarios/Fangs-in-the-Dark . BoardGameGeek thread 3525865 answered 403.

## The Bree-landers player

- **Turn order.** The Bree-landers player is last, and is not scored (recommended: agent recommendation; no source names it).
- **Elimination.** It stays when the first player is eliminated: the token passes it, and its threat follows the new first player's. With no human player left the players lose (recommended: agent recommendation; no source names it).
- **Jack leaving play.** The loss holds while his text is blank or he is turned (`span-settled`, `alep.faq-307014`; main session ruling), and so does the loss to Follow the Trail.
- **Its cards.** Jack's resources pay only its own costs, and its cards are player cards (`span-settled`, `rr.ownership-and-control`, the sheet).
- **Bree-landers Response (309052).** Optional; with 1 card left that card enters play; with none, nothing (`span-settled`, `rr.response`, `alep.bree-landers-deck`).
- **Wolf-biter (309058).** It cancels 1 damage of an undefended attack as the damage is dealt (`literal`).

## The quest

- **Follow the Trail (309059).** Its 3 time counters are placed when it enters play at Setup, though it is added, not revealed: without them "Time 3" does nothing (recommended: agent recommendation; no source names it).
- **Stage 1B (309071).** Each player, the Bree-landers too, chooses a ready character; with none ready, nothing (recommended: agent recommendation; no source names it). "Here" means progress on the stage card only (`span-settled`).
- **Stage 2 (309072).** A stage reached during the quest phase does not punish that phase (`literal`). Each player discards from the encounter deck (recommended: agent recommendation; no source names it).
- **Stage 3 (309073).** "The highest Attack" is printed Attack in the encounter deck and discard pile, the player choosing among equals; "each other player" is every player but the first, the Bree-landers too. No effect can make another location the active one (`literal`). Progress on Girdley Island does not count as progress here (`span-settled`). The active location it discards goes to the encounter discard pile, an Ancient Dwarven Post too: a discard is not a defeat or an exploring, so Victory does not count (`rr.victory`, `span-settled`, as reading 10 of `docs/scenarios/fell-summer/pies-for-the-party.md`). Not taken: `ltp.victory-x`, which sends every discard of a Victory card to the victory display.

## Encounter cards

- **Girdley Island and Orc-eyes (309060).** The card turns over into the staging area before he attacks (recommended: agent recommendation; no source names it). His additional attack is dealt no shadow card, and the earlier ones are discarded first, so it cannot repeat (`span-settled`, `faq.additional-attacks`). A cancelled shadow effect is still a shadow effect (recommended: agent recommendation; no official ruling names this card). No limit per round (`literal`).
- **Pack Matriarch (309061).** X counts herself (`span-settled`). A Wolf destroyed with her keeps the Last Gasp she gave it (recommended: agent recommendation; no source names it).
- **Cover of Darkness (309066).** Every engaged Wolf goes to one player: the player before the one who reveals the card (`span-settled`, `alep.previous-player`).
- **Eyes in the Moonlight (309067).** X is fixed when the effect resolves (`span-settled`, `rr.lasting-effects`).
- **Ambush (309069).** With no attack made, a cancelled one too, Stalking Wolf is fetched (recommended: agent recommendation; no source names it).
- **Tracked by Scent (309070).** It goes to one of the first player's own heroes, never Jack (`span-settled`, the sheet). The hero's controller chooses the discard or the damage; with no card it is the damage (researched: https://alongextendedparty.com/semi-official-errata-faq-1-10/).
- **Hunting Grounds (309065).** With no Wolf enemy in the discard pile it cannot be travelled to (`span-settled`, `rr.travel`).
- **Bone-white Cliffs (309064).** X counts the Bree-landers' allies in play; an ally turned enemy does not count (`span-settled`, `alep.turncoat-characters`).

## Table

Code: `src/play/words/seat.ts` (the seat's name and whose decision it is), `src/play/readouts/fell-summer/fangs.ts`, `fangs-words.ts`, `words/asks/fangs-in-the-dark.ts`, `words/fell-summer/fangs.ts`; test `src/play/scenarios/fangs-in-the-dark-table.test.ts`; moments `test/scenarios/fangs-in-the-dark/screens.ts`.

| Piece | On the table | Lines |
| --- | --- | --- |
| Bree-landers player | A seat of its own, named "Bree-landers" in titles, rows, the log and the outcome and never "Player N". Its threat dial reads "Bree"; a tap shows its area (Wolfsbane Jack and his resources, its Items and allies, its engaged enemies), and a second tap its threat panel, which says whose threat it is and that losing Jack loses the game. Its dial warns when Jack has 2 hit points or fewer left. | 309051:A:1, 309052:A:3 |
| Its decisions | The dock's title opens "For the Bree-landers", with two players "Player 1 for the Bree-landers" (the first player). Its planning turn says it has no hand. At an online table the first player sees its area while asked for it. | 309051:A:1 |
| Its deck | A pile under "Bree-landers" with its count. It opens no list. | 309052:A:1 |
| Follow the Trail | The **Trail dial**: the time counters left; near at 2 and critical at 1, since the last one removed loses the game. A tap shows the card. | 309059:A:1, 309059:A:2 |
| Orc-eyes | Girdley Island turned over: the name and stats of its back in the staging area, drawn with the card's side B picture. | 309060:A:2 |

A row whose damage destroys Wolfsbane Jack, or that removes the last time counter, arms a second tap that names the loss.

The Setup of 309071 (record 309071:setup:1) makes the deck, the Bree-landers' area and Follow the Trail, the rows above.
