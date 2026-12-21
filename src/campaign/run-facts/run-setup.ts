// Rules: ltp.campaign-setup-checklist, dcce.hard-expert (data/rules/entries.json). How a finished game was set up, as far as a feat reads it
// (docs/brief.md, Feats): the difficulty, the mode card and, for each seat, the deck's id, whether it is a
// pre-built deck unchanged and the products its player cards come from. Read from the dealt loadout, never from a save's later decks; nothing is typed. Pure.
import { z } from "zod";

import { DIFFICULTIES, startingResourcesSchema, type Difficulty, type StartingResources } from "../../catalog/scenario-data.ts";

import { MODE_CARDS, type ModeCard } from "../xp.ts";

// One seat's deck as the run keeps it.
// - `deckId`: the saved deck the seat dealt (null for a deck that was not saved).
// - `prebuilt`: the heroes and cards are exactly one pre-built deck's (a starter deck, a product's decklist), so no card was added, dropped or swapped; null when the build could not list the known decks, so no feat reads it.
// - `packs`: for each distinct set of packs a hero or deck card is printed in, those pack codes sorted; a card printed in two packs gives one set of two. A small-pool win asks for the fewest packs that hold one pack of each set.
//   Null when the catalog gave no pack for the cards.
export type SeatSetup = { deckId: string | null; prebuilt: boolean | null; packs: string[][] | null };

// - `own`: the seat this device played, set on an online table's run (two players, one seat each); absent when the player played every seat. A feat that reads a deck or the heroes a player chose reads that seat only (docs/architecture.md, Run facts).
// - `progression`: the progression the game was dealt from and the step whose pool held its decks (src/campaign/progression); absent on every other game, and on a run written before it.
//   For such a run `packs` covers every card the game brought: the heroes, the deck, the loot and the cards set aside from the side deck.
// - `mirror`: the Mirror logs an online game of The Mirror of Galadriel ended with, for the Villain it was played against (`MirrorResult`, src/campaign/standalone.ts); the next briefing reads the own seat's log (src/campaign/alep-standalone/mirror-log.ts, mirrorResultsOf).
export type ProgressionTag = { id: string; step: string };
export type RunSetup = { difficulty: Difficulty; startingResources?: StartingResources; modeCard: ModeCard | null; seats: SeatSetup[]; own?: 0 | 1; progression?: ProgressionTag; mirror?: { villain: string; log: string[][] } };

/** What a run's `setup` column must read as (`readRunSetup`). */
export const runSetupSchema = z.strictObject({
  difficulty: z.enum(DIFFICULTIES),
  startingResources: startingResourcesSchema.optional(),
  modeCard: z.enum(MODE_CARDS).nullable(),
  seats: z.array(z.strictObject({ deckId: z.string().nullable(), prebuilt: z.boolean().nullable(), packs: z.array(z.array(z.string())).nullable() })),
  own: z.union([z.literal(0), z.literal(1)]).optional(),
  progression: z.strictObject({ id: z.string().min(1), step: z.string().min(1) }).optional(),
  mirror: z.strictObject({ villain: z.string(), log: z.array(z.array(z.string())) }).optional(),
});

/** The setup a run's `setup` column holds, or null for none or for one that does not read. */
export function readRunSetup(value: unknown): RunSetup | null {
  const read = runSetupSchema.safeParse(value);
  return read.success ? read.data : null;
}

/** The seats' index a player's own choices are read from: the seat of an online run, or every seat when the run has no `own`. */
export function ownSeats<T>(seats: readonly T[], setup: Pick<RunSetup, "own"> | null | undefined): readonly T[] {
  const own = setup?.own;
  const seat = own === undefined ? undefined : seats[own];
  return seat === undefined ? seats : [seat];
}

/** A deck a product prints ready to play: its heroes and each card with its copies. */
export type KnownDeck = { heroes: readonly string[]; cards: readonly { code: string; count: number }[] };

/** What the deal kept of one seat. */
// `brought`, set for a game dealt from a progression: every code the game brought (heroes, deck, loot and the side deck's cards set aside), whose packs the run keeps in place of the heroes' and the deck's.
export type DealtSeat = { deckId: string | null; heroes: readonly string[]; deck: readonly string[]; brought?: readonly string[] };

const sorted = (codes: Iterable<string>): string[] => [...codes].sort();

// The deck as a sorted list of codes, one for each copy.
function copies(cards: readonly { code: string; count: number }[]): string {
  return sorted(cards.flatMap((card) => Array.from({ length: card.count }, () => card.code))).join(",");
}

/** Whether the seat's heroes and cards are exactly those of one of the known decks. The side deck does not count: a deck is changed by what it plays. */
export function unchangedPrebuilt(seat: Pick<DealtSeat, "heroes" | "deck">, known: readonly KnownDeck[]): boolean {
  const heroes = sorted(seat.heroes).join(",");
  const deck = sorted(seat.deck).join(",");
  return known.some((one) => sorted(one.heroes).join(",") === heroes && copies(one.cards) === deck);
}

/** The distinct sets of packs the cards of a seat are printed in, each sorted, the sets in order; null when no card has a pack. */
export function packSetsOf(codes: readonly string[], packs: ReadonlyMap<string, readonly string[]> | undefined): string[][] | null {
  if (!packs) return null;
  const seen = new Map<string, string[]>();
  for (const code of new Set(codes)) {
    const printed = packs.get(code);
    if (printed && printed.length > 0) seen.set(sorted(new Set(printed)).join(","), sorted(new Set(printed)));
  }
  return seen.size === 0 ? null : [...seen.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, set]) => set);
}

export type SetupInput = {
  difficulty: Difficulty;
  modeCard?: ModeCard | undefined;
  seats: readonly DealtSeat[];
  // Null when the known decks could not be read: no seat is then said to be changed or unchanged.
  known: readonly KnownDeck[] | null;
  /** The resources each hero was dealt with when the game used a number the loadout kept; absent is the difficulty's printed number. */
  startingResources?: StartingResources | undefined;
  packs?: ReadonlyMap<string, readonly string[]> | undefined;
  /** The seat this device played, on an online table. */
  own?: 0 | 1 | undefined;
  /** The progression the game was dealt from (docs/brief.md, Progression); absent on every other game. */
  progression?: ProgressionTag | undefined;
};

/** The setup facts of a deal. */
export function setupOf(input: SetupInput): RunSetup {
  return {
    difficulty: input.difficulty,
    ...(input.startingResources === undefined ? {} : { startingResources: input.startingResources }),
    modeCard: input.modeCard ?? null,
    ...(input.own === undefined ? {} : { own: input.own }),
    ...(input.progression === undefined ? {} : { progression: { id: input.progression.id, step: input.progression.step } }),
    seats: input.seats.map((seat) => ({ deckId: seat.deckId, prebuilt: input.known == null ? null : unchangedPrebuilt(seat, input.known), packs: packSetsOf(seat.brought ?? [...seat.heroes, ...seat.deck], input.packs) })),
  };
}
