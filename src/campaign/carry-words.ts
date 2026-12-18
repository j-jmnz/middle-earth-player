// How the cards a Resolution keeps for the next campaign read (01131:B:2): one phrase for the Resolution sentence, the Campaign Log's row and
// the campaign setup's offer. Pure, so a test reads it.
import { ENGLISH_THREAT, seatPenalty, signed, threatWords, type ThreatWords } from "./two-towers-view.ts";

type Carried = { code: string; perPlayer?: boolean };

/** The words these phrases are built from. `src/campaign` imports no menu words, so a screen builds this from its table (`carryTable`, src/screens/campaign/carry-words.ts); a caller that passes none gets English. */
export type CarryWords = {
  /** "and": the joint before the last part of a list. */
  and: string;
  /** What stands before and after a card's name when a copy goes to each player ("a " and " for each player"). */
  perPlayerBefore: string;
  perPlayerAfter: string;
  /** What stands before a card's name when one card is kept twice or more ("2 copies of "). */
  copiesBefore: (count: number) => string;
  heroes: (count: number) => string;
  fallenHeroes: (count: number) => string;
  captives: (count: number) => string;
  poolCards: (count: number) => string;
  enemies: (count: number) => string;
  /** "a +1 threat penalty", and "threat penalties (Player 1: +3 · Player 2: +1)". */
  penalty: (signed: string) => string;
  penalties: (words: string) => string;
  emptyLog: string;
  /** The Threat Modifiers row's own words ("None", "Player 2: "). */
  threat: ThreatWords;
};

const many = (count: number, one: string, other: string): string => `${count} ${count === 1 ? one : other}`;

export const ENGLISH_CARRY: CarryWords = {
  and: "and",
  perPlayerBefore: "a ",
  perPlayerAfter: " for each player",
  copiesBefore: (count) => `${count} copies of `,
  heroes: (count) => many(count, "hero", "heroes"),
  fallenHeroes: (count) => many(count, "fallen hero", "fallen heroes"),
  captives: (count) => many(count, "captive", "captives"),
  poolCards: (count) => many(count, "card in the pool", "cards in the pool"),
  enemies: (count) => many(count, "enemy under The Black Gate", "enemies under The Black Gate"),
  penalty: (signed) => `a ${signed} threat penalty`,
  penalties: (words) => `threat penalties (${words})`,
  emptyLog: "an empty log",
  threat: ENGLISH_THREAT,
};

/** One part of the phrase: the card and the words around its name ("a " and " for each player", "2 copies of "). */
export type CarryPart = { code: string; before: string; after: string };

/** The cards as the parts of one phrase, duplicates collapsed: a copy of one card for each player, or 2 copies of one card. */
export function carryParts(cards: readonly Carried[], words: CarryWords = ENGLISH_CARRY): CarryPart[] {
  const rows = new Map<string, { code: string; count: number; perPlayer: boolean }>();
  for (const card of cards) {
    const key = `${card.code}\u0000${card.perPlayer === true}`;
    const row = rows.get(key);
    if (row) row.count += 1;
    else rows.set(key, { code: card.code, count: 1, perPlayer: card.perPlayer === true });
  }
  return [...rows.values()].map((row) => (row.perPlayer ? { code: row.code, before: words.perPlayerBefore, after: words.perPlayerAfter } : row.count > 1 ? { code: row.code, before: words.copiesBefore(row.count), after: "" } : { code: row.code, before: "", after: "" }));
}

/** The cards as one phrase, duplicates collapsed: "Mendor and a Mendor's Support for each player". Two copies of one card read "2 copies of Name". */
export function carryWords(cards: readonly Carried[], nameOf: (code: string) => string, words: CarryWords = ENGLISH_CARRY): string {
  return andList(carryParts(cards, words).map((part) => `${part.before}${nameOf(part.code)}${part.after}`), words.and);
}

/** "A", "A and B", "A, B and C": an "and" only before the last. */
export function andList(parts: readonly string[], and = "and"): string {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} ${and} ${parts.at(-1)}` : (parts[0] ?? "");
}

/** What a finished save hands on: the counts, and the threat penalties (the table's, and each seat's own where it took one, as the log's Threat Modifiers row reads them). */
type Continued = { heroes: number; fallen: number; captives: number; pool: number; penalty: number; penaltyBySeat?: readonly number[]; seatCount?: number; enemies?: number };

/** The permanent threat penalty of a finished save in words: "a +1 threat penalty", and with a penalty a seat took of its own the Threat Modifiers row's words ("threat penalties (Player 1: +3 · Player 2: +1)"); none for no penalty. */
function penaltyWords(offer: Continued, words: CarryWords): string[] {
  const bySeat = offer.penaltyBySeat ?? [];
  if (bySeat.every((amount) => amount === 0)) return offer.penalty !== 0 ? [words.penalty(signed(offer.penalty))] : [];
  const seats = offer.seatCount ?? 1;
  const log = { threatPenalty: offer.penalty, threatPenaltyBySeat: bySeat };
  return seats === 1 ? [words.penalty(signed(seatPenalty(log, 0)))] : [words.penalties(threatWords(log, seats, words.threat))];
}

/** What a continued save takes in from a finished save of the box before it, a zero left out: "3 heroes, 1 fallen hero, 1 captive, 2 cards in the pool and a +1 threat penalty". The enemies under The Black Gate come last. */
export function continueWords(offer: Continued, words: CarryWords = ENGLISH_CARRY): string {
  const count = (n: number, say: (count: number) => string): string[] => (n > 0 ? [say(n)] : []);
  const parts = [...count(offer.heroes, words.heroes), ...count(offer.fallen, words.fallenHeroes), ...count(offer.captives, words.captives), ...count(offer.pool, words.poolCards), ...penaltyWords(offer, words), ...count(offer.enemies ?? 0, words.enemies)];
  return parts.length === 0 ? words.emptyLog : andList(parts, words.and);
}

/** "is" for one card or a copy of one card for each player ("A Ranger Sense for each player is kept"), "are" for several cards or several copies of one. */
export function carryVerb(cards: readonly Carried[]): "is" | "are" {
  return cards.length > 1 ? "are" : "is";
}
