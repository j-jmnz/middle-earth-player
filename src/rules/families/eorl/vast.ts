// Rules: alep.vast, rr.travel, rr.step-3-4, rr.triggered-ability (data/rules/entries.json).
// Vast (A Long-extended Party's Children of Eorl, docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): a location with the keyword has the additional text "Travel: Each player must either exhaust a Mount attachment or a hero they
// control." and "Response: After placing progress on this location from questing successfully (even if this location is explored), place an additional progress on any vast location for each Mount attachment the players control."
// The Travel cost joins the location's own through grantedTravel (grapple/travel.ts); the Response runs from the settle hook once the quest resolved, and it is optional (rr.triggered-ability: "Unless prefaced by the word forced, all action and response abilities are optional"): the first player places the progress
// or declines, and picks the vast location when several are in play.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, ruleCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { printedKeywordsBlank } from "../../core/keywords.ts";
import { flagged, inPlay, livingSeats } from "../../core/state.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import { stepCursor } from "../../interpret/new-steps.ts";
import { placeProgress } from "../../interpret/effect-verbs.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import { askTarget } from "../../windows/choices.ts";
import { exhaustCard } from "../../interpret/player-verbs.ts";
import { mountsOf, readyMountsOrHeroes } from "./mounts.ts";

const VAST_TRAVEL: Instruction = { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "ExhaustMountOrHero" }] };

/** Whether the card has the vast keyword: printed, with its text box not blank and its keywords not taken away. */
export function isVast(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  // A card the table has no printed entry for (a test's stand-in) has no keyword.
  return card != null && ctx.cards.get(card.code)?.keywords.vast === true && !flagged(state, id, "losesKeywords") && !printedKeywordsBlank(state, id, ctx.cards);
}

/** Whether the instruction is the Travel cost the vast keyword gives (each player exhausts a Mount attachment or a hero). */
export const isVastTravel = (instruction: Instruction): boolean => instruction.verb === "ForEachPlayer" && instruction.instructions.some((inner) => inner.verb === "ExhaustMountOrHero");

const vastLocations = (state: ScenarioState, ctx: ReduceContext): string[] => Object.values(state.cards).filter((card) => inPlay(card.zone) && isVast(state, card.id, ctx)).map((card) => card.id);

/** The Travel cost the vast keyword gives a location: each player exhausts a Mount attachment or a hero (grantedTravel, grapple/travel.ts). */
export function vastTravel(state: ScenarioState, locationId: string, ctx: ReduceContext): readonly Instruction[] {
  return isVast(state, locationId, ctx) ? [VAST_TRAVEL] : [];
}

/** The players cannot travel to a vast location while one living player has no ready Mount attachment and no ready hero (rr.travel). */
export function vastUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext): boolean {
  if (!isVastTravel(instruction)) return false;
  return livingSeats(state).some((seat) => readyMountsOrHeroes(state, seat, ctx).length === 0);
}

/** ExhaustMountOrHero: the actor exhausts one ready Mount attachment or hero they control, the one they choose when both kinds, or several cards, are ready. With none, nothing happens (the Travel cost was then unpayable). */
export function exhaustMountOrHero(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = readyMountsOrHeroes(state, focus.seat, ctx);
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (options.length === 0) return state;
  if (!chosen) return askTarget(state, { instruction: { verb: "ExhaustMountOrHero" }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  return exhaustCard(state, chosen);
}

/** PlaceVastProgress: `amount` progress on a vast location in play. */
export function placeVastProgress(state: ScenarioState, amount: number, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = vastLocations(state, ctx);
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (options.length === 0) return state;
  if (!chosen) return askTarget(state, { instruction: { verb: "PlaceVastProgress", amount }, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  return placeProgress(state, chosen, amount, ctx, steps);
}

const newSteps = stepCursor();

/**
 * The settle hook of the Response: each progress the quest resolution (rr.step-3-4) placed on a vast location, explored or not, offers the first player to place one more progress on a vast location for each Mount attachment the players control, or to decline.
 * The progress steps the quest resolution pushes follow the `quest` step it pushes in the same call, so only those count; the same cause is on the progress a card effect places on the active location (placeOn, families/south/locations.ts), and that follows no `quest` step.
 */
export function vastResponse(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const fresh = newSteps(steps);
  let next = state;
  let resolved = false;
  for (const step of fresh) {
    if (step.kind === "quest") resolved = true;
    if (!resolved || step.kind !== "progress" || step.amount <= 0 || !("rule" in step.cause) || step.cause.rule !== "rr.step-3-4" || !isVast(next, step.targetId, ctx)) continue;
    const amount = livingSeats(next).reduce((sum, seat) => sum + mountsOf(next, seat, ctx).length, 0);
    const card = next.cards[step.targetId];
    // With no vast location left in play (the only one was explored) there is nothing to place on.
    if (amount <= 0 || !card || vastLocations(next, ctx).length === 0) continue;
    const place = { verb: "Choose", who: "actor", options: [{ id: "place", instructions: [{ verb: "PlaceVastProgress", amount }] }, { id: "decline", instructions: [] }] } as Instruction;
    next = pushEffectFrame(next, { frame: "forced", sourceId: step.targetId, actor: next.firstPlayer, peril: false, effectId: `${card.code}:vast`, instructions: [place], cancel: null, blockCancel: null, cause: ruleCause("alep.vast") }, steps);
  }
  return next;
}
