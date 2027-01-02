// The cards of a progression's time (docs/brief.md, Progression): the packs the steps up to the current one open, the gate that holds a deck to
// them and the collection the deck editor reads. Pure; the engine and src/rules know nothing of it.
import type { Problem } from "../briefing.ts";
import type { LoadoutSeat } from "../loadout.ts";
import type { CardsOpen, Progression } from "./row.ts";
import type { ProgressionPath, ProgressionStep } from "./schema.ts";

/** What a progression leaves out of its path: the Saga Expansions (a choice at its start) and the fan-made steps (while no fan-made set is on). */
export type PathChoices = { sagas: boolean; fanMade: boolean };

/** The steps a progression walks, in path order: a Saga Expansion's only with the sagas on, a fan-made step's only while fan-made content is on. */
export function stepsOf(path: ProgressionPath, choices: PathChoices): readonly ProgressionStep[] {
  return path.steps.filter((step) => (choices.sagas || !step.saga) && (choices.fanMade || step.origin === undefined));
}

/** Everything the pool of a step depends on beside the path: what the path leaves out, how the cards of a cycle open, and the step the progression began at. */
export type PoolChoices = PathChoices & { cards: CardsOpen; start: string };

/** The choices of a progression, with fan-made content on or off: the one way the deal, the judge and the screens read them, so they hold a deck to the same pool. */
export const choicesOf = (progression: Pick<Progression, "sagas" | "cards" | "start">, fanMade: boolean): PoolChoices => ({ sagas: progression.sagas, fanMade, cards: progression.cards, start: progression.start });

/** Whether a step is one of a cycle's products (the deluxe box or an Adventure Pack). A Saga Expansion and a print-on-demand scenario are products of their own, in the middle of a cycle or not. */
const inCycle = (step: ProgressionStep): boolean => !step.saga && !step.optional;

/** A step with the packs the player gets on reaching it: the packs the pool did not hold before. */
export type OpenedStep = { step: ProgressionStep; packs: readonly string[] };

/** Each step the progression walks with the packs it opens. With `cards` "cycle", the first step of a cycle opens the packs of all its steps and the later ones
 * open none. A progression that began inside a cycle opens the rest of it at the step it began at: the steps before that one were not played, so each keeps its own packs. */
export function openedSteps(path: ProgressionPath, choices: PoolChoices): OpenedStep[] {
  const steps = stepsOf(path, choices);
  const held = new Set<string>();
  // The cycles the player has reached: at a step in play their packs are all open.
  const reached = new Set<string>();
  const startAt = Math.max(0, path.steps.findIndex((step) => step.id === choices.start));
  return steps.map((step) => {
    if (inCycle(step)) reached.add(step.campaign);
    const whole = choices.cards === "cycle" && path.steps.indexOf(step) >= startAt;
    const cycles = whole ? steps.filter((one) => inCycle(one) && reached.has(one.campaign)).flatMap((one) => one.packs) : [];
    const packs = [...new Set([...cycles, ...step.packs])].filter((pack) => !held.has(pack));
    for (const pack of packs) held.add(pack);
    return { step, packs };
  });
}

/** Where a step stands among the steps the progression walks. A step it does not walk is an error: the caller names a step of `stepsOf`. */
function indexOfStep(path: ProgressionPath, opened: readonly OpenedStep[], stepId: string): number {
  const at = opened.findIndex((one) => one.step.id === stepId);
  if (at < 0) throw new Error(`progression path "${path.id}" has no step "${stepId}" with these choices`);
  return at;
}

/** The pack codes the player has at a step, in the order they opened, each once. */
export function poolOf(path: ProgressionPath, stepId: string, choices: PoolChoices): string[] {
  const opened = openedSteps(path, choices);
  return opened.slice(0, indexOfStep(path, opened, stepId) + 1).flatMap((one) => one.packs);
}

/** `poolOf` of every step the progression walks, in path order. */
export function poolsOf(path: ProgressionPath, choices: PoolChoices): ReadonlySet<string>[] {
  const held: string[] = [];
  return openedSteps(path, choices).map(({ packs }) => {
    held.push(...packs);
    return new Set(held);
  });
}

/** How far a pool goes, for the lines that say it: the name of a step, and the id of the cycle whose later packs it holds too (null when it holds none). At a Nightmare step the name is the
 * last other step before it: a Nightmare step has no player cards, and its own name ("Core Set Nightmare Decks") would read as the cards it names. */
export type PoolReach = { step: string; cycle: string | null };

export function reachOf(path: ProgressionPath, stepId: string, choices: PoolChoices): PoolReach {
  const opened = openedSteps(path, choices);
  const at = indexOfStep(path, opened, stepId);
  const pool = new Set(opened.slice(0, at + 1).flatMap((one) => one.packs));
  const ahead = choices.cards === "cycle" ? opened.slice(at + 1).find(({ step }) => inCycle(step) && step.packs.some((pack) => pool.has(pack))) : undefined;
  const named = opened.slice(0, at + 1).findLast((one) => one.step.nightmare !== true) ?? opened[at];
  return { step: named?.step.name ?? "", cycle: ahead?.step.campaign ?? null };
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
export type ComputedCollection = { id: string; name: string; notOwned: readonly string[]; fanMadeOn: readonly string[]; through: PoolReach };

/**
 * The collection of a progression at a step: every official pack of `universe` (the packs the Collection screen lists) that is not in the pool is switched off,
 * and a fan-made step's packs in the pool are on. `through` says how far the pool goes. It is computed, never saved.
 */
export function progressionCollection(progression: Pick<Progression, "id" | "name" | "sagas" | "cards" | "start">, path: ProgressionPath, stepId: string, fanMade: boolean, universe: Iterable<string>): ComputedCollection {
  const choices = choicesOf(progression, fanMade);
  const pool = new Set(poolOf(path, stepId, choices));
  const fanPacks = new Set(path.steps.filter((step) => step.origin !== undefined).flatMap((step) => step.packs));
  return {
    id: progressionCollectionId(progression.id),
    name: progression.name,
    notOwned: [...new Set(universe)].filter((pack) => !pool.has(pack) && !fanPacks.has(pack)).sort(),
    fanMadeOn: [...pool].filter((pack) => fanPacks.has(pack)).sort(),
    through: reachOf(path, stepId, choices),
  };
}
