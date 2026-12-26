// The words of a player's own move in the Log (round-notes.ts): the card played, the ability used, the travel. Pure.
import { hostName, playWords } from "../../cards/host-words.ts";
import { listAnd } from "../../words/list.ts";
import { seatSubject } from "../../words/seat.ts";
import { seatsOf, type LogNames } from "./log.ts";
import type { LogMove } from "./round-notes.ts";

/** The move in one line. */
export function moveWords(move: LogMove, names: LogNames): string {
  const { intent } = move;
  const who = seatSubject(seatsOf(names), move.seat);
  const does = (one: string, many: string) => (names.ally === move.seat ? many : one);
  switch (intent.type) {
    case "Mulligan":
      return `${who} ${does("takes", "take")} a mulligan`;
    case "Travel":
      return `${move.together ? "The players travel" : `${who} ${does("travels", "travel")}`} to ${names.card(intent.locationId)}`;
    case "PlayCard": {
      const name = names.card(intent.cardId);
      // The banner's own words of a play ("Played Sting on Gandalf"), with the seat in front.
      const played = intent.hostId ? playWords(name, hostName(names.card, intent.hostId, names.ally), intent.hostId, names.into?.(intent.cardId), 2, true, names.ally) : `Played ${name}`;
      return `${who} ${does("plays", "play")}${played.slice("Played".length)}`;
    }
    case "Trigger": {
      const verb = move.inHand ? does("plays", "play") : does("uses", "use");
      return `${who} ${verb} ${names.card(intent.cardId)}`;
    }
    default:
      return who;
  }
}

/** Names in a sentence: "Aragorn", "Aragorn and Legolas". */
export const namesOf = (ids: readonly string[], card: (cardId: string) => string): string => listAnd(ids.map(card));
