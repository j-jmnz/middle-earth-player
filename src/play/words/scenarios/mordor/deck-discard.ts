// Rules: rr.running-out-of-cards (data/rules/entries.json); ledger lines 22106:B:2, 22107:B:2 (docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md, Table). The words of the end-of-round deck discard, as the log line and the banner say it. Pure.
import { plural } from "../../list.ts";

/** The log line of the end-of-round discard: how many cards left a deck. `who` names the player; it is null in a game of one player, as the other banner lines leave it out. */
export const deckDiscardWords = (count: number, who: string | null): string => `${who ?? "You"} ${who ? "discards" : "discard"} ${plural(count, "card", "cards")} from the top of ${who ? "their" : "your"} deck`;
