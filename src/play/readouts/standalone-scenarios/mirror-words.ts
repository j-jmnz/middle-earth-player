// Rules: alep.faq-the-mirror-of-galadriel-decks, alep.the-mirror-of-galadriel-mirror-log, alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger lines 505019:A:2, 505005:B:1, 505044:A:2 (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, Table).
// The words of the pieces The Mirror of Galadriel's records create (mirror.ts beside it): the wave decks, the Mirror log and B, the One Ring and its Ring-lord. Pure.
import { plural } from "../../words/list.ts";

/** The name of each deck that lies beside the encounter deck. */
export const DECK_NAMES = { wave1: "Wave 1 deck", wave2: "Wave 2 deck", villain: "Villain deck" } as const;

/** The note of the Waves dial: the deck Siege of Middle-earth reveals from, and what an empty one does. */
export const wavesWords = (current: keyof typeof DECK_NAMES | undefined, left: number): string => {
  if (current == null) return "No wave deck is current yet. Siege of Middle-earth reveals from the current wave deck when the staging step begins.";
  return left === 0
    ? `The ${DECK_NAMES[current]} is current and empty. Siege of Middle-earth reveals nothing from it.`
    : `Siege of Middle-earth reveals from the ${DECK_NAMES[current]} at the start of the staging step: ${plural(left, "card", "cards")} left. A card that leaves play goes to the encounter discard pile.`;
};

/** One line of the decks list: the deck, its size and "current" for the one Siege reveals from. */
export const deckLine = (name: string, cards: number, current: boolean): string => `${name}: ${plural(cards, "card", "cards")}${current ? " (current)" : ""}`;

/** The note of the Boons dial: B is each player's own count of boons in their Mirror log. */
export const boonsWords = (counts: readonly number[]): string =>
  counts.length === 1 ? `B is ${counts[0]}: the boons in your Mirror log, earned in earlier games and in this one.` : `B is each player's own count of boons in their Mirror log: ${counts.map((count, seat) => `Player ${seat + 1} ${count}`).join(", ")}.`;

/** One line of the Mirror log list: the boons a player holds, each name once with its copies. */
export const logLine = (who: string | null, names: readonly string[]): string => {
  const copies = new Map<string, number>();
  for (const name of names) copies.set(name, (copies.get(name) ?? 0) + 1);
  const boons = [...copies].map(([name, count]) => (count > 1 ? `${name} x${count}` : name)).join(", ");
  return `${who ? `${who}: ` : ""}${names.length === 0 ? "none" : boons}`;
};

/** The note of the Ring dial: whose hero bears The One Ring, which side lies up, and what losing it does. */
export const ringWords = (bearer: string, tempting: boolean): string =>
  `The One Ring lies on ${bearer}, ${tempting ? "Tempting" : "Claimed"} side up. Its bearer is the Ring-lord and its controller the Ring-lord player. If The One Ring leaves play, the players lose.`;
