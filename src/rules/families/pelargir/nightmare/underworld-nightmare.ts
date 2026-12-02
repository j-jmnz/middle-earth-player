// Rules: ats.underworld, rr.reveal, rr.in-play-and-out-of-play, faq.reveal-and-add (data/rules/entries.json); ledger lines 902201:A:3, 902201:A:4, 902204:A:2, 902206:A:2, 902208:A:2.
// What the Steward's Fear Nightmare cards do with the underworld deck and the stacks under a location (docs/scenarios/against-the-shadow/the-stewards-fear.md, Nightmare): cards join the deck again, a card goes under the active location, a removed Plot is revealed, a stack is revealed at a
// travel. They use the deck's own helpers (underworld.ts); no card of another game reads them.
import type { Instruction } from "../../../../catalog/boundary.ts";

import { printedOf } from "../../../core/printed.ts";
import { shuffleIds } from "../../../core/seed.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { startReveal } from "../../../windows/frames.ts";
import type { Focus } from "../../index.ts";
import { underworldDeck } from "../underworld.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

// A card that has just joined the deck, before the shuffle gives it its place.
const UNPLACED = Number.MAX_SAFE_INTEGER;

/** ShuffleIntoUnderworld: the cards named join the underworld deck facedown (zone set aside, with a place in the stack) and the whole deck is shuffled with the game's seed. */
export function shuffleIntoUnderworld(state: ScenarioState, instruction: Verb<"ShuffleIntoUnderworld">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const ids = instruction.pick ? pickCandidates(state, instruction.pick, focus.seat, [], focus.sourceId, ctx) : [instruction.card ? refCard(state, instruction.card, scope) : scope.subject ?? null].filter((id): id is string => id != null && state.cards[id] != null);
  if (ids.length === 0) return state;
  let next = state;
  for (const id of ids) next = updateCard(moveCard(next, id, { zone: "setAside" }), id, { face: "down", controller: null, stackedAt: UNPLACED, damage: 0, progress: 0, resources: 0 });
  const rolled = shuffleIds(underworldDeck(next), next.seed, next.seedCursor);
  next = { ...next, seedCursor: rolled.cursor };
  rolled.ids.forEach((id, place) => {
    next = updateCard(next, id, { stackedAt: place });
  });
  return next;
}

/** StackUnderActive: the card goes facedown under the active location, out of play, where the settle sweep of underworld.ts reveals it once the location has left play. */
export function stackUnderActive(state: ScenarioState, instruction: Verb<"StackUnderActive">, focus: Focus): ScenarioState {
  const id = instruction.card ? refCard(state, instruction.card, frameScope(state, focus.seat, focus.sourceId)) : focus.sourceId;
  const location = state.activeLocation;
  if (!id || !location || !state.cards[id]) return state;
  return updateCard(moveCard(state, id, { zone: "under", locationId: location }), id, { face: "down", controller: null, damage: 0, progress: 0, resources: 0 });
}

/** RevealRemoved: one removed-from-game card with the Trait, picked with the game's seed, is revealed by the actor and so added to the staging area; with `clearsSource` the source's progress and resource tokens come off first. */
export function revealRemoved(state: ScenarioState, instruction: Verb<"RevealRemoved">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cleared = instruction.clearsSource && focus.sourceId && state.cards[focus.sourceId] ? updateCard(state, focus.sourceId, { progress: 0, resources: 0 }) : state;
  const removed = Object.values(cleared.cards)
    .filter((card) => card.zone === "removed" && printedOf(ctx.cards, card.code).traits.includes(instruction.trait))
    .map((card) => card.id)
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  if (removed.length === 0) return cleared;
  const rolled = shuffleIds(removed, cleared.seed, cleared.seedCursor);
  return startReveal({ ...cleared, seedCursor: rolled.cursor }, focus.seat, ctx, steps, rolled.ids[0]);
}

/** RevealStackUnder: every facedown card under the source is revealed in full, the first one first. The reveals wait on the stack one over the other, so each resolves before the next starts. */
export function revealStackUnder(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stacked = Object.values(state.cards)
    .filter((card) => card.zone === "under" && card.face === "down" && card.host === focus.sourceId)
    .map((card) => card.id)
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  let next = state;
  for (const id of stacked.reverse()) next = startReveal(updateCard(next, id, { host: null }), focus.seat, ctx, steps, id);
  return next;
}
