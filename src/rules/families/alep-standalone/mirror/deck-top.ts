// Rules: alep.the-mirror-of-galadriel-2-villain-gandalf, alep.turncoat (data/rules/entries.json); ledger line 506087:B:2.
// Gandalf's Villain side: each player plays with the top card of their deck faceup, and "whenever the top card of your deck could be played as if it were in your hand, it must immediately be played, ignoring resource match. Allies and
// attachments may be played during any action window this way". Each ally played this way gains turncoat; a unique top card with a copy in play is discarded; the next card turns faceup when the top one leaves.
// The rule is a settle sweep (`deckTopSweep`): it discards a blocked top card, and for an ally or an attachment that could be played it pushes a frame that spends the cost (the player chooses the heroes, any resource pays) and runs
// PlayDeckTop. An event on top is not forced: it is offered as an Action or Response from the top, any hero paying for it (`mirrorPlayable`, `mirrorIcons`: the three calls of player/deck-play.ts).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { withPlayed } from "../../../core/played.ts";
import { playsOntoHost, printedOf, type Sphere } from "../../../core/printed.ts";
import { uniqueBlocked } from "../../../core/keywords.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { livingSeats } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { Window } from "../../../core/window-types.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { playCost } from "../../../player/attach.ts";
import { playWindowReason } from "../../../player/planning.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectData } from "../../encounter/moves.ts";
import { playPlaces, putOn } from "../../attachments/play.ts";
import { spendablePools } from "../../costs/verbs.ts";
import { canEnter, enterPlay } from "../../play/enter.ts";
import type { Focus } from "../../index.ts";
import { turnCard } from "./ring.ts";
import { mirrorOf } from "./types.ts";

/** The effect id of the frame that plays a top card (the table words its sheet by it). */
export const DECK_TOP_FRAME = "mirror:deck-top";

// Any hero's resources pay for the top card: it is every icon while it lies on top of its player's deck.
const EVERY_ICON: readonly Sphere[] = ["leadership", "tactics", "spirit", "lore", "neutral", "fellowship", "baggins"];

/** Whether the seat plays with the top card of its deck faceup now (Gandalf shows his Villain side). */
export const mirrorTopFaceUp = (state: ScenarioState, seat: number): boolean => state.mirror?.topFaceup === true && state.seats[seat]?.deck[0] != null;

/** Whether the card is the top card of the seat's deck while that deck lies faceup: it counts as in the hand. */
export const mirrorPlayable = (state: ScenarioState, cardId: string, seat: number): boolean => state.mirror?.topFaceup === true && state.seats[seat]?.deck[0] === cardId;

/** The icons every hero is considered to have while it pays for this card: all of them when it is the faceup top card of its controller's deck. */
export function mirrorIcons(state: ScenarioState, heroId: string, cardId: string): readonly Sphere[] {
  const seat = state.cards[heroId]?.controller;
  return seat != null && mirrorPlayable(state, cardId, seat) ? EVERY_ICON : [];
}

// The state the play checks read: the seat's action window in the planning phase, so the checks of an ally and an attachment are the ones of the hand (any window is an action window for this rule).
function asAction(state: ScenarioState, seat: number): ScenarioState {
  const window: Window = { kind: "pass" };
  return { ...state, window, mode: "planning", activeSeat: seat, planningSeat: seat };
}

// The cost to spend when the top card is an ally or an attachment the seat could play now, or null: any other card is not forced.
function forcedCost(state: ScenarioState, seat: number, id: string, ctx: ReduceContext): number | null {
  const card = state.cards[id];
  if (!card) return null;
  const printed = printedOf(ctx.cards, card.code);
  const attachment = playsOntoHost(printed);
  if (printed.type !== "ally" && !attachment) return null;
  if (playWindowReason(asAction(state, seat), id, ctx) !== null) return null;
  if (!attachment && !canEnter(state, id, ctx)) return null;
  const hosts = attachment ? playPlaces(state, seat, card.code, ctx, { cardId: id, deckPlay: true }) : [];
  if (attachment && hosts.length === 0) return null;
  const cost = playCost(state, id, seat, ctx, hosts[0] ?? null);
  return cost != null && spendablePools(state, seat, {}, ctx).total >= cost ? cost : null;
}

/** The settle sweep: a unique top card with a copy in play is discarded, an ally or an attachment that could be played is played; each is one step, and the sweep runs again for the card turned up next. */
export function deckTopSweep(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.mirror?.topFaceup !== true || state.stack.length > 0 || state.lost || state.failure || state.stageCleared) return state;
  if (state.window && state.window.kind !== "pass" && state.window.kind !== "frameAction") return state;
  for (const seat of livingSeats(state)) {
    const id = state.seats[seat]?.deck[0];
    const card = id ? state.cards[id] : undefined;
    if (!id || !card || state.mirror.topSkip === id) continue;
    if (uniqueBlocked(state, printedOf(ctx.cards, card.code), ctx.cards)) return queueEvent(moveCard(state, id, { zone: "discard", seat }), { trigger: "discardedFromDeck", seat, cardId: id });
    const cost = forcedCost(state, seat, id, ctx);
    if (cost == null) continue;
    // An open action window waits behind the frame and comes back after it, as it does behind an event.
    const frame = { frame: "forced" as const, sourceId: id, actor: seat, peril: false, effectId: DECK_TOP_FRAME, instructions: [{ verb: "SpendResources" as const, amount: cost }, { verb: "PlayDeckTop" as const, id }], cancel: null, blockCancel: null, cause: ruleCause("alep.the-mirror-of-galadriel-2-villain-gandalf"), ...(state.window ? { resume: { window: state.window, seat: state.activeSeat } } : {}) };
    return pushEffectFrame({ ...state, window: null }, frame, steps);
  }
  return state;
}

/**
 * PlayDeckTop: the top card of the acting player's deck, its cost paid, is played: an ally enters their play area and gains turncoat (it turns into an enemy engaged with them), an attachment goes onto a host they choose.
 * It is announced as played and as entered play. A card that cannot enter play stays on top and the sweep leaves it alone.
 */
export function playDeckTop(state: ScenarioState, instruction: InstructionOf<"PlayDeckTop">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = focus.seat;
  const id = instruction.id;
  const card = state.cards[id];
  if (!card || card.zone !== "deck" || state.seats[seat]?.deck[0] !== id) return state;
  const printed = printedOf(ctx.cards, card.code);
  const skipped: ScenarioState = { ...state, mirror: { ...mirrorOf(state), topSkip: id } };
  if (!playsOntoHost(printed)) {
    if (!canEnter(state, id, ctx)) return skipped;
    const entered = enterPlay(state, id, seat, {}, focus, ctx, steps);
    if (entered === state) return skipped;
    const played = queueEvent(withPlayed(entered, id, card.code, seat), { trigger: "played", seat, cardId: id });
    return turnCard(played, id, ctx, steps);
  }
  const hosts = playPlaces(state, seat, card.code, ctx, { cardId: id, deckPlay: true });
  if (hosts.length === 0) return skipped;
  const host = focus.chosen != null && hosts.includes(focus.chosen) ? focus.chosen : hosts.length === 1 ? hosts[0] : undefined;
  if (host == null) return effectData(state) ? askTarget(state, { instruction, seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, hosts) : state;
  const placed = putOn(moveCard(state, id, { zone: "hand", seat }), id, host, seat, ctx, steps);
  return queueEvent(withPlayed(placed, id, card.code, seat), { trigger: "played", seat, cardId: id });
}
