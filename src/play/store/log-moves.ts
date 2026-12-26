// The words of a player's own move in the Log (round-notes.ts): the card played and what paid for it, the ability used and its printed line, the travel. Pure.
import { hostName, playWords } from "../cards/host-words.ts";
import { listAnd, plural } from "../words/list.ts";
import { seatSubject } from "../words/seat.ts";
import type { LogNames } from "./log.ts";
import type { LogMove } from "./round-notes.ts";

const seats = (names: Pick<LogNames, "ally">) => (names.ally != null ? { ally: names.ally } : {});

/** What paid for a card: "2 resources from Éowyn, 1 from Elrond", or null when it cost nothing. */
export function paidWords(payments: readonly { heroId: string; amount: number }[], card: (cardId: string) => string): string | null {
  const paid = payments.filter((payment) => payment.amount > 0);
  if (paid.length === 0) return null;
  return paid.map((payment, at) => `${at === 0 ? plural(payment.amount, "resource") : payment.amount} from ${card(payment.heroId)}`).join(", ");
}

/** The move and, under it, its cause: what paid for the card, or the printed line of the ability. */
export function moveWords(move: LogMove, names: LogNames): { text: string; cause: string | null } {
  const { intent } = move;
  const who = seatSubject(seats(names), move.seat);
  const does = (one: string, many: string) => (names.ally === move.seat ? many : one);
  switch (intent.type) {
    case "Keep":
      return { text: `${who} ${does("keeps", "keep")} the opening hand`, cause: null };
    case "Mulligan":
      return { text: `${who} ${does("takes", "take")} a mulligan`, cause: null };
    case "Travel":
      return { text: `${move.together ? "The players travel" : `${who} ${does("travels", "travel")}`} to ${names.card(intent.locationId)}`, cause: null };
    case "DeclineTravel":
      return { text: move.together ? "The players do not travel" : `${who} ${does("does", "do")} not travel`, cause: null };
    case "PlayCard": {
      const name = names.card(intent.cardId);
      // The banner's own words of a play ("Played Sting on Gandalf"), with the seat in front.
      const played = intent.hostId ? playWords(name, hostName(names.card, intent.hostId, names.ally), intent.hostId, names.into?.(intent.cardId), 2, true, names.ally) : `Played ${name}`;
      return { text: `${who} ${does("plays", "play")}${played.slice("Played".length)}`, cause: paidWords(intent.payments, names.card) };
    }
    case "Trigger": {
      const verb = move.inHand ? does("plays", "play") : does("uses", "use");
      return { text: `${who} ${verb} ${names.card(intent.cardId)}`, cause: names.effectLine?.(intent.effectId) ?? paidWords(intent.payments ?? [], names.card) };
    }
    default:
      return { text: who, cause: null };
  }
}

/** Names in a sentence: "Aragorn", "Aragorn and Legolas". */
export const namesOf = (ids: readonly string[], card: (cardId: string) => string): string => listAnd(ids.map(card));
