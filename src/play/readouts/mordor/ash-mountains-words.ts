// Rules: docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md (Table); ledger lines 22106:B:2, 22107:B:2, 22092:A:3, 22099:A:2, 22101:A:1, 22101:A:2. The words of Under the Ash Mountains' top-bar dials and seat marks (ash-mountains.ts beside them). Pure.
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The who of a deck: "your" solo, "Player 2's" two-handed. */
export const deckWho = (seats: number, seat: number): string => (seats > 1 ? `Player ${seat + 1}'s` : "your");

/** The log line of the end-of-round discard: how many cards left a deck. `who` names the player; it is null in a game of one player, as the other banner lines leave it out. */
export const deckDiscardWords = (count: number, who: string | null): string => `${who ?? "You"} ${who ? "discards" : "discard"} ${plural(count, "card", "cards")} from the top of ${who ? "their" : "your"} deck`;

/** The seat mark of the deck clock: the cards left in the deck ("P1 31", solo "Deck 31"). */
export const deckMarkLabel = (seat: number | null, left: number): string => `${seat == null ? "Deck" : `P${seat + 1}`} ${left}`;

/** What a tap on a seat's deck mark says: the cards left against the X the end of the round discards, and the Deeps cards of that seat. */
export const deckMarkWords = (seats: number, seat: number, left: number, x: number, under: number): string => {
  const who = deckWho(seats, seat);
  const next = left <= x ? ` The end of this round discards ${x}: ${seats > 1 ? `Player ${seat + 1} is` : "you are"} eliminated.` : "";
  const deeps = under > 0 ? ` ${plural(under, "card", "cards")} of ${who} deck lie facedown under Hideous Deeps.` : "";
  return `${who[0]?.toUpperCase()}${who.slice(1)} deck holds ${plural(left, "card", "cards")}. At the end of each round ${x} are discarded from the top, and a player with no card left is eliminated.${next}${deeps}`;
};

/** What a tap on the Discard dial says: X, and how it is counted. */
export const deckDialWords = (x: number, lines: readonly string[]): string =>
  `At the end of this round each player discards ${plural(x, "card", "cards")} from the top of his deck: 1 more than the quest cards in play. A player with no card left in his deck is eliminated. ${lines.join(" ")}`;

/** The warning of the Discard dial: whose deck the next end of the round empties. */
export const deckWarnWords = (seats: number, empties: readonly number[]): string =>
  seats <= 1 ? "The end of this round empties your deck and eliminates you. The game is lost." : `The end of this round empties ${empties.map((seat) => `Player ${seat + 1}'s`).join(" and ")} deck and eliminates ${empties.length > 1 ? "them" : "that player"}.`;

export const deckLine = (seats: number, seat: number, left: number): string => `${deckWho(seats, seat)[0]?.toUpperCase()}${deckWho(seats, seat).slice(1)} deck: ${plural(left, "card", "cards")}.`;

export const tunnelsLimitWords = (): string => "3 resources let progress be placed here";

/** What a tap on the Tunnels dial says: the resources against the 3, and what each explored active location adds. */
export const tunnelsWords = (held: number): string =>
  `${plural(held, "resource", "resources")} on The Tunnels of Torech Gorgor. Each time an active location is explored 1 more is placed. No progress can be placed on it until it holds 3.${held >= 3 ? " Progress can be placed now." : ""}`;

export const patrolLimitWords = (cap: number): string => `No more than ${cap} progress on the main quest each round`;

/** What a tap on the Patrol's cap dial says. */
export const patrolCapWords = (placed: number, cap: number): string =>
  `${placed} of the ${cap} progress that can be placed on the main quest this round while Torech Gorgor Patrol is in the staging area. A current side quest takes progress with no cap, and none of it is counted here.`;

/** What a tap on the Deeps dial says: how many cards lie under it and whose. */
export const deepsWords = (total: number, lines: readonly string[]): string =>
  `${plural(total, "card", "cards")} facedown under Hideous Deeps. When it is explored they are shuffled into their owners' decks; if it leaves play any other way they go to their owners' discard piles. ${lines.join(" ")}`.trim();
