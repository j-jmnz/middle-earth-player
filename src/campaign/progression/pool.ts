// The cards of a progression's time (docs/brief.md, Progression): the packs of the steps up to the current one, the gate that holds a deck to
// them and the collection the deck editor reads. Pure; the engine and src/rules know nothing of it.
import { printedIn, type PrintedRow } from "../../catalog/collection.ts";
import type { Problem } from "../briefing.ts";
import type { LoadoutSeat } from "../loadout.ts";
import type { ProgressionPath, ProgressionStep } from "./schema.ts";

/** What a progression leaves out of its path: the Saga Expansions (a choice at its start) and the fan-made steps (while no fan-made set is on). */
export type PathChoices = { sagas: boolean; fanMade: boolean };

/** The steps a progression walks, in path order: a Saga Expansion's only with the sagas on, a fan-made step's only while fan-made content is on. */
export function stepsOf(path: ProgressionPath, choices: PathChoices): readonly ProgressionStep[] {
  return path.steps.filter((step) => (choices.sagas || !step.saga) && (choices.fanMade || step.origin === undefined));
}

/** The pack codes of every step up to and including this one, in path order, each once. A step the progression does not walk is an error: the caller names a step of `stepsOf`. */
export function poolOf(path: ProgressionPath, stepId: string, sagas: boolean, fanMade: boolean = false): string[] {
  const steps = stepsOf(path, { sagas, fanMade });
  const at = steps.findIndex((step) => step.id === stepId);
  if (at < 0) throw new Error(`progression path "${path.id}" has no step "${stepId}" with these choices`);
  return [...new Set(steps.slice(0, at + 1).flatMap((step) => step.packs))];
}

/** The packs of the steps before this one: what the pool held when the player reached it. Empty for the first step and for a step the progression does not walk. */
export function packsBefore(path: ProgressionPath, stepId: string, choices: PathChoices): ReadonlySet<string> {
  const steps = stepsOf(path, choices);
  const at = steps.findIndex((step) => step.id === stepId);
  return new Set(steps.slice(0, Math.max(at, 0)).flatMap((step) => step.packs));
}

/** The deck-legal player cards the packs add to a pool that holds `held`: a card printed in one of the packs and in none the pool had. A reprint box (a Starter Deck, the Revised Core Set) adds
 * the cards the player has not met, whichever product printed them first. */
export function newCardsOf<T extends PrintedRow>(rows: readonly T[], packs: readonly string[], held: ReadonlySet<string>): T[] {
  if (packs.length === 0) return [];
  return rows.filter((row) => {
    const printed = printedIn(row);
    return printed.some((pack) => packs.includes(pack)) && !printed.some((pack) => held.has(pack));
  });
}

/** The packs of a deck-legal card: `World.packs` (every printing). A code it does not hold is no pack at all. */
export type PacksOf = (code: string) => readonly string[] | undefined;

/**
 * The cards of a deck that no pack of the pool prints, each code once, the heroes first. A card printed in an early and a late pack is in the
 * pool; a card with no pack is outside it. `cards` is every other code the deck brings (its cards, its loot, what it sets aside from its side deck).
 */
export function deckInPool(heroes: readonly string[], cards: readonly string[], pool: ReadonlySet<string>, packsOf: PacksOf): string[] {
  const outside = new Set<string>();
  for (const code of [...heroes, ...cards]) if (!(packsOf(code) ?? []).some((pack) => pool.has(pack))) outside.add(code);
  return [...outside];
}

/** The codes a dealt seat brings into the game: its heroes (the saga's slot hero too), its deck with the cards set aside, and its loot deck. Master Burglar comes from the collection, not from the deck, so it is no card of the pool. */
export function broughtBy(seat: Pick<LoadoutSeat, "heroes" | "deck" | "loot">): { heroes: readonly string[]; cards: readonly string[] } {
  return { heroes: seat.heroes, cards: [...seat.deck, ...(seat.loot ?? [])] };
}

/** The briefing's refusals for a progression deal: one problem for each seat whose deck brings a card outside the pool. */
export function poolProblems(seats: readonly Pick<LoadoutSeat, "heroes" | "deck" | "loot">[], pool: ReadonlySet<string>, packsOf: PacksOf, nameOf: (code: string) => string): Problem[] {
  return seats.flatMap((seat, index) => {
    const brought = broughtBy(seat);
    const outside = deckInPool(brought.heroes, brought.cards, pool, packsOf);
    if (outside.length === 0) return [];
    const who = seats.length === 1 ? "The deck" : `Seat ${index + 1}'s deck`;
    return [{ rule: "Cards of the progression's time", message: `${who} has cards from later packs than the progression has reached: ${outside.map(nameOf).join(", ")}.` }];
  });
}

/** The id of a progression's computed collection, the one its deck list names (`collectionOf`, src/screens/collection/collections.ts). */
export const PROGRESSION_COLLECTION_PREFIX = "progression:";
export const progressionCollectionId = (progressionId: string): string => `${PROGRESSION_COLLECTION_PREFIX}${progressionId}`;
/** Whether a collection id is a progression's computed collection: the deck editor and the pool then list only the cards of the pool. */
export const isProgressionCollection = (collectionId: string): boolean => collectionId.startsWith(PROGRESSION_COLLECTION_PREFIX);

/** The id of the progression a computed collection belongs to. */
export const progressionOfCollection = (collectionId: string): string => collectionId.slice(PROGRESSION_COLLECTION_PREFIX.length);

/** A collection as the screens keep it (the switches of src/catalog/collection.ts). */
export type ComputedCollection = { id: string; name: string; notOwned: readonly string[]; fanMadeOn: readonly string[]; through: string };

/**
 * The collection of a progression at a step: every official pack of `universe` (the packs the Collection screen lists) that is not in the pool is switched off,
 * and a fan-made step's packs in the pool are on. `through` is the step's name. It is computed, never saved.
 */
export function progressionCollection(progression: { id: string; name: string }, path: ProgressionPath, stepId: string, sagas: boolean, fanMade: boolean, universe: Iterable<string>): ComputedCollection {
  const pool = new Set(poolOf(path, stepId, sagas, fanMade));
  const fanPacks = new Set(path.steps.filter((step) => step.origin !== undefined).flatMap((step) => step.packs));
  return {
    id: progressionCollectionId(progression.id),
    name: progression.name,
    notOwned: [...new Set(universe)].filter((pack) => !pool.has(pack) && !fanPacks.has(pack)).sort(),
    fanMadeOn: [...pool].filter((pack) => fanPacks.has(pack)).sort(),
    through: path.steps.find((step) => step.id === stepId)?.name ?? "",
  };
}
