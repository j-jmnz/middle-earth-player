// Rules: rr.effects, rr.first-player, rr.damage, rr.traits, rr.ownership-and-control (data/rules/entries.json); ledger lines 306203:A:1, 306204:A:1, 306205:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Locations and treacheries).
// The one-off verbs of the treacheries of Blood in the Isen: Coordinated Assault's three kinds of thing to discard, Heavy Losses' characters discarded one at a time, Open Rebellion's damage and its count of Noble heroes.
import type { Condition, Instruction, InstructionOf, PickSpec } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import { placeDamage } from "../../../core/damage.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { raiseThreat } from "../../../core/threat-dial.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { holds, hasTrait } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import type { Focus } from "../../index.ts";
import { queueFront } from "./queue.ts";

const ATTACHMENT = (host: Partial<PickSpec>): PickSpec => ({ type: "attachment", control: "you", ...host });
const CHARACTER_YOU: PickSpec = { type: "character", control: "you" };

// The seven things Coordinated Assault lists, in the order they are discarded: the attachments before the ally that may carry them, the random card last. `pick` is what the player can choose among, `steps` what is done with the card.
const KINDS: Readonly<Record<string, { readonly pick?: PickSpec; readonly steps: readonly Instruction[] }>> = {
  resource: { pick: { type: "hero", control: "you", hasResources: true }, steps: [{ verb: "DiscardResources", amount: 1, target: "picked" }] },
  "character attachment": { pick: ATTACHMENT({ on: { type: "character", control: "any" } }), steps: [{ verb: "DiscardPicked" }] },
  "enemy attachment": { pick: ATTACHMENT({ hostedBy: "enemy" }), steps: [{ verb: "DiscardPicked" }] },
  "location attachment": { pick: ATTACHMENT({ hostedBy: "location" }), steps: [{ verb: "DiscardPicked" }] },
  "player side quest": { pick: { type: "card", cardType: "player-side-quest", control: "you", stagingOnly: true }, steps: [{ verb: "DiscardPicked" }] },
  ally: { pick: { type: "ally", control: "you" }, steps: [{ verb: "DiscardPicked" }] },
  "card from hand": { steps: [{ verb: "DiscardRandomFromHand" }] },
};

// Whether the first player can do the kind now.
function possible(state: ScenarioState, kind: string, focus: Focus, ctx: ReduceContext): boolean {
  const entry = KINDS[kind];
  if (!entry) return false;
  if (!entry.pick) return (state.seats[state.firstPlayer]?.hand.length ?? 0) > 0;
  const condition: Condition = { kind: "canPick", pick: entry.pick };
  return holds(state, condition, { actor: state.firstPlayer, sourceId: focus.sourceId, returned: 0 }, ctx);
}

/** DiscardKinds: the first player chooses `count` different kinds one at a time among those they can do, then the cards go: a player who can do fewer discards what they can. A choice with one kind left is not asked. */
export function discardKinds(state: ScenarioState, instruction: InstructionOf<"DiscardKinds">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const taken = [...(instruction.kinds ?? []), ...(focus.chosen && KINDS[focus.chosen] && !(instruction.kinds ?? []).includes(focus.chosen) ? [focus.chosen] : [])];
  const open = Object.keys(KINDS).filter((kind) => !taken.includes(kind) && possible(state, kind, focus, ctx));
  if (taken.length < instruction.count && open.length > 0) {
    const next: Instruction = { ...instruction, kinds: taken };
    const only = open[0];
    if (open.length === 1 && only) return discardKinds(state, next, { ...focus, chosen: only }, ctx, steps);
    return queueFront(state, state.firstPlayer, [{ verb: "Choose", who: "firstPlayer", options: open.map((kind) => ({ id: kind, instructions: [{ ...next, kinds: [...taken, kind] }] })) }], steps);
  }
  const done = Object.keys(KINDS).filter((kind) => taken.includes(kind));
  return queueFront(state, state.firstPlayer, done.flatMap((kind): Instruction[] => { const entry = KINDS[kind]; return entry ? [...(entry.pick ? [{ verb: "Pick" as const, pick: entry.pick }] : []), ...entry.steps] : []; }), steps);
}

/** DiscardAnyCharacters: the actor may discard a character they control, and then another, until they stop. */
export function discardAnyCharacters(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  return queueFront(state, focus.seat, [
    {
      verb: "Choose",
      who: "actor",
      options: [
        { id: "stop", instructions: [] },
        { id: "discard", requires: { kind: "canPick", pick: CHARACTER_YOU }, instructions: [{ verb: "Pick", pick: CHARACTER_YOU }, { verb: "DiscardPicked" }, { verb: "DiscardAnyCharacters" }] },
      ],
    },
  ], steps);
}

/** DamageEachRaiseByTrait: each card in the pick's pool (the cards that match its filters and its control, rr.ownership-and-control) takes the damage; the actor then raises their threat by 1 for each of them that has the trait and took it (the card is counted although the damage destroyed it). */
export function damageEachRaiseByTrait(state: ScenarioState, instruction: InstructionOf<"DamageEachRaiseByTrait">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cause = currentCause(steps, UNATTRIBUTED);
  let next = state;
  let counted = 0;
  // The pool of the pick, not every card that fits its filters: "each hero they control" leaves the heroes of the other players alone (the control of the pick is part of the pool).
  // Counting is true because the verb reads every card of the pool, not a choice: the pick is not a player card effect choice, so immunity does not hide a card (see `counting` in pick.ts).
  for (const id of pickCandidates(state, instruction.pick, focus.seat, [], focus.sourceId, ctx, undefined, undefined, true)) {
    const noble = hasTrait(next, id, instruction.trait, ctx);
    const logged = steps.length;
    next = placeDamage(next, id, instruction.amount, ctx.cards, steps, "framework", cause);
    // The damage that landed is in the steps placeDamage wrote: a card the damage destroyed still counts, one whose damage was prevented does not.
    if (noble && steps.slice(logged).some((step) => step.kind === "damage" && step.targetId === id && step.amount > 0)) counted += 1;
  }
  return raiseThreat(next, focus.seat, counted, steps, cause);
}
