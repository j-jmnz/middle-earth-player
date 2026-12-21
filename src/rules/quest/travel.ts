// Rules: rr.travel, rr.active-location, rr.step-4-2, ltp.phase-4-travel, ltp.traveling-to-locations (data/rules/entries.json).
import type { Instruction } from "../../catalog/boundary.ts";

import { effectCause, ruleCause } from "../core/cause.ts";
import { pushEffectFrame } from "../interpret/effect-frames.ts";
import { textBlank } from "../families/attachments/hold.ts";
import { recordsOfFace } from "../families/dreamchaser/faces.ts";
import { grantedTravel } from "../families/grapple/travel.ts";
import { familyTravelCost, familyTravelDivert } from "../interpret/family-hooks.ts";
import type { EngineStep } from "../core/intents.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { announceExplored } from "./stage-reveal.ts";
import { travelTo } from "./quest.ts";
import { offerResponses } from "../windows/responses.ts";
import { travelBlocked } from "../interpret/restrictions.ts";
import type { ScenarioState } from "../core/state.ts";
import { mirrorTravelPending } from "../families/alep-standalone/mirror/active.ts";
import { areaSeats, withView } from "../families/breaking/areas.ts";
import { inPlay, markReached } from "../core/state.ts";
import { fireForced } from "../windows/triggers.ts";
import { topFrame } from "../windows/windows.ts";
import { pushDeep } from "../families/wilderland/deep.ts";
import { pushDiscover } from "../families/wilderland/discover.ts";

// A seat's travel opportunity is taken or declined. Stages that are separate give each living seat one in player order, so the Travel phase's opportunity is
// over only when the last has had its own (mec109.multiple-staging-areas); with one staging area it is over at once.
export function travelTaken(state: ScenarioState): ScenarioState {
  if (state.separate && areaSeats(state).some((seat) => !(state.travelDone ?? []).includes(seat))) return state;
  // Shared engine: The Mirror of Galadriel gives each player without an active location an opportunity (alep-standalone/mirror/active.ts).
  if (mirrorTravelPending(state)) return state;
  const { travelDone: _done, ...rest } = state;
  return markReached(rest, "traveled");
}

/** The cost a family puts on traveling (or on declining to travel, `locationId` null), resolved in a frame of its own for the card whose rule charges it (12160:A:1, families/sea/streets.ts). */
function chargeFrame(state: ScenarioState, ctx: ReduceContext, locationId: string | null, steps: EngineStep[]): ScenarioState {
  const charge = familyTravelCost(state, ctx, locationId);
  if (!charge) return state;
  const code = state.cards[charge.source]?.code ?? "";
  return pushEffectFrame(
    state,
    { frame: "travel", sourceId: charge.source, actor: state.firstPlayer, peril: false, effectId: `${code}:travel`, instructions: charge.instructions, causes: charge.instructions.map(() => ruleCause("rr.travel")), cancel: null, blockCancel: null },
    steps,
  );
}

/** The DeclineTravel intent: the opportunity is taken, and a rule that charges for not traveling resolves its cost in a frame of its own. */
export function declineTravel(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return chargeFrame({ ...travelTaken(state), window: null }, ctx, null, steps);
}

const TRAVEL_HERE: Instruction = { verb: "Travel", to: "self" };

// The players move to the location: it becomes the active location, the Travel phase ends, and
// Responses to the travel are offered. Forced effects on the location "after it becomes the active location" (141048:A:2)
// resolve first, so their frames go on top. Null if the location cannot be traveled to.
export function travelNow(state: ScenarioState, locationId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (travelBlocked(state, ctx, locationId)) return null;
  const traveled = travelTo(state, locationId, ctx.cards, steps);
  if (!traveled) return null;
  // The travel opportunity is taken; the Travel phase ends after the window that follows it (rr.framework-steps, 4.2).
  const moved = traveled.mode === "travel" ? travelTaken(traveled) : traveled;
  // A location explored on arrival (rr.explored) never became the active location: nothing hears of the travel or resolves its keywords, and the cards that answer an explored location hear that.
  const arrived = traveled.cards[locationId];
  if (!arrived || !inPlay(arrived.zone)) return announceExplored(moved, locationId, ctx, steps);
  // A Deep location is discarded and replaced once the Responses to the travel are done: its frame goes under them (families/wilderland/deep.ts, emce.deep); a Discover location resolves its keyword there too (families/wilderland/discover.ts, emce.discover).
  const offered = offerResponses(pushDiscover(pushDeep(moved, locationId, ctx, steps), locationId, ctx, steps), { trigger: "traveled", seat: null, cardId: locationId }, ctx, steps);
  // A Forced effect "After travelling to ~" (01107:A:1) resolves before the Responses, as every Forced effect does (rr.forced).
  const forced = fireForced(offered, { trigger: "traveled", seat: null, cardId: locationId }, ctx, steps);
  // The Responses "after it becomes the active location" (12026:A:2) are offered once its Forced effects (141048:A:2) have resolved.
  const became = { trigger: "becameActive", seat: null, cardId: locationId } as const;
  return fireForced(offerResponses(forced, became, ctx, steps), became, ctx, steps);
}

/** Whether the Travel effect running now made another location the active location: one is active that was not when the effect began (Dark-wood Grove reveals Giant Web). */
export function effectMadeActive(state: ScenarioState): boolean {
  const data = topFrame(state)?.data;
  return data?.kind === "effect" && state.activeLocation != null && state.activeLocation !== (data.activeAtStart ?? null);
}

// Whether a Travel effect travels itself: a Travel instruction at its top level or in an option of its Choose (Secret Entrance names a card type first, 132045:A:2).
function travelsItself(instructions: readonly Instruction[]): boolean {
  return instructions.some((instruction) => instruction.verb === "Travel" || (instruction.verb === "Choose" && instruction.options.some((option) => travelsItself(option.instructions))));
}

// The Travel intent. A location with a Travel effect makes the first player resolve it first, in a
// frame that can wait for a player, and the travel happens when the frame reaches its last step.
export function travelIntent(state: ScenarioState, locationId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const location = state.cards[locationId];
  if (!location) return state;
  // A rule that interrupts the travel (904701:A:3) resolves instead of it; the travel opportunity stays open for another choice.
  const diverted = familyTravelDivert(state, ctx, locationId, steps);
  if (diverted) return diverted;
  // A location whose printed text box is blank has no Travel effect (rr.blank).
  // Only the Travel effect of the side the location shows works (12068:B:3, families/dreamchaser/faces.ts).
  const effects = textBlank(state, locationId, ctx.cards) ? [] : recordsOfFace(location, ctx.effects.filter((effect) => effect.cardCode === location.code)).filter((effect) => effect.timing === "travel");
  const first = effects[0];
  // A Travel cost another card gave the location comes after its own (families/grapple/travel.ts).
  const granted = grantedTravel(state, locationId, ctx);
  // A family's charge for traveling here (leaving Streets of Umbar, 12160:A:1) is paid first, in a frame of its own over the location's.
  const charged = familyTravelCost(state, ctx, locationId) != null;
  if (!first && granted.length === 0 && !charged) {
    // Once stages are separate the seat travels to its own active location (families/breaking/areas.ts).
    let refused = false;
    const traveled = withView(state, state.separate ? state.activeSeat : undefined, (view) => {
      const moved = travelNow(view, locationId, ctx, steps);
      refused = moved == null;
      return moved ?? view;
    });
    return refused ? state : { ...traveled, window: null };
  }
  const frame = pushEffectFrame(
    { ...state, window: null },
    {
      frame: "travel",
      sourceId: locationId,
      // The seat that travels, once stages are separate; the first player otherwise (rr.first-player).
      actor: state.separate || state.mirror ? state.activeSeat : state.firstPlayer,
      peril: false,
      effectId: first?.id ?? `${location.code}:travel`,
      ...(state.activeLocation != null ? { activeAtStart: state.activeLocation } : {}),
      // A Travel effect that travels itself, before the test the card prints after it (Eastern Mines, 901605:A:1), needs no travel at the end.
      instructions: [...effects.flatMap((effect) => effect.instructions), ...granted, ...(effects.some((effect) => travelsItself(effect.instructions)) ? [] : [TRAVEL_HERE])],
      causes: [...effects.flatMap((effect) => effect.instructions.map(() => effectCause(effect))), ...granted.map(() => ruleCause("rr.travel"))],
      cancel: null,
      blockCancel: null,
    },
    steps,
  );
  return chargeFrame(frame, ctx, locationId, steps);
}
