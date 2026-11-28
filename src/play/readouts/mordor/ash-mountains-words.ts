// Rules: docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md (Table); ledger lines 22106:B:2, 22107:B:2, 22092:A:3, 22099:A:2, 22101:A:1, 22101:A:2. The words of Under the Ash Mountains' top-bar dials and seat marks (ash-mountains.ts beside them). Pure.
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The who of a deck: "your" solo, "Player 2's" two-handed. */
export const deckWho = (seats: number, seat: number): string => (seats > 1 ? `Player ${seat + 1}'s` : "your");

const capital = (words: string): string => `${words[0]?.toUpperCase() ?? ""}${words.slice(1)}`;

/** The log line of the end-of-round discard: how many cards left a deck. `who` names the player; it is null in a game of one player, as the other banner lines leave it out. */
export const deckDiscardWords = (count: number, who: string | null): string => `${who ?? "You"} ${who ? "discards" : "discard"} ${plural(count, "card", "cards")} from the top of ${who ? "their" : "your"} deck`;

/** The seat mark of the deck clock, with its noun: "P1 · Deck 31", solo "Deck 31" (the label a wide bar shows beside the dial). */
export const deckMarkLabel = (seat: number | null, left: number): string => `${seat == null ? "" : `P${seat + 1} · `}Deck ${left}`;

/** The caption of the mark where the bar has no room beside the dial (46 pt of words): the noun and the count, and a "!" before them when the end of this round empties the deck. The seat is the dial's own place in the row. */
export const deckMarkCaption = (left: number, empties: boolean): string => `${empties ? "! " : ""}Deck ${left}`;

/** What a tap on a seat's deck mark says: the cards left against the X the end of the round discards, and the Deeps cards of that seat. The danger is the warning's words, said once. */
export const deckMarkWords = (seats: number, seat: number, left: number, x: number, under: number): string => {
  const who = deckWho(seats, seat);
  const deeps = under > 0 ? ` ${plural(under, "card", "cards")} of ${who} deck ${under === 1 ? "lies" : "lie"} facedown under Hideous Deeps.` : "";
  return `${capital(who)} deck holds ${plural(left, "card", "cards")}. At the end of each round ${x} ${x === 1 ? "is" : "are"} discarded from the top, and a player with no card left is eliminated.${deeps}`;
};

/** What a tap on the Discard dial says: X, and how it is counted. */
export const deckDialWords = (x: number, lines: readonly string[], solo: boolean): string =>
  `${solo ? `At the end of this round you discard ${plural(x, "card", "cards")} from the top of your deck: 1 more than the quest cards in play. With no card left in your deck you are eliminated.` : `At the end of this round each player discards ${plural(x, "card", "cards")} from the top of their deck: 1 more than the quest cards in play. A player with no card left in their deck is eliminated.`} ${lines.join(" ")}`;

/**
 * The warning of the deck clock, with no closing period. `empties` are the seats whose deck the end of this round empties (or, `near`, whose deck lasts no more than 2 rounds at this rate); `living` is the seats still in the game. When the empties are
 * every seat that is left, the game is lost (rr.player-elimination).
 */
export const deckWarnWords = (seats: number, living: number, empties: readonly number[], near = false): string => {
  const decks = empties.length === 1 ? `${deckWho(seats, empties[0] ?? 0)} deck` : `${empties.map((seat) => deckWho(seats, seat)).join(" and ")} decks`;
  if (near) return `${capital(decks)} ${empties.length === 1 ? "lasts" : "last"} 2 more rounds at most`;
  const out = seats <= 1 ? "you" : empties.length > 1 ? "them" : "that player";
  return `The end of this round empties ${decks} and eliminates ${out}${empties.length >= living ? ". The game is lost" : ""}`;
};

export const deckLine = (seats: number, seat: number, left: number): string => `${capital(deckWho(seats, seat))} deck: ${plural(left, "card", "cards")}.`;

export const tunnelsLimitWords = (): string => "3 resources let progress be placed here";

/** What a tap on the Tunnels dial says: the resources against the 3, and what each explored active location adds. */
export const tunnelsWords = (held: number): string =>
  `${plural(held, "resource", "resources")} on The Tunnels of Torech Gorgor. Each time an active location is explored 1 more is placed. No progress can be placed on it until it holds 3 resources (not progress).${held >= 3 ? " Progress can be placed now." : ""}`;

export const patrolLimitWords = (cap: number): string => `No more than ${cap} progress on the main quest each round`;

/** The name of the Patrol's cap dial. */
export const patrolCapName = (cap: number): string => `Progress placed on the main quest this round, no more than ${cap}:`;

/** What a tap on the Patrol's cap dial says. */
export const patrolCapWords = (placed: number, cap: number): string =>
  `${placed} of the ${cap} progress that can be placed on the main quest this round while Torech Gorgor Patrol is in the staging area. A current side quest takes progress with no cap, and none of it is counted here.`;

/** The line of one seat under the Deeps dial: "2 are from your deck." */
export const deepsLine = (seats: number, seat: number, count: number): string => `${count} ${count === 1 ? "is" : "are"} from ${deckWho(seats, seat)} deck.`;

/** What a tap on the Deeps dial says: how many cards lie under every Hideous Deeps in play and whose. */
export const deepsWords = (total: number, lines: readonly string[]): string =>
  `${plural(total, "card", "cards")} facedown under Hideous Deeps. When it is explored they are shuffled into their owners' decks; if it leaves play any other way they go to their owners' discard piles. ${lines.join(" ")}`.trim();
