// Rules: mec109.multiple-staging-areas, rr.attachment-cards, rr.in-play-and-out-of-play, rr.reveal, rr.staging, rr.guarded, rr.restricted
// (data/rules/entries.json). The player Guarded (X) keyword and the Trap cards' "Play ~ into the staging area unattached" have
// no rules text in data/rules: the card text and the objective Guarded rule (rr.guarded) are read instead.
//
// Attachments that go somewhere other than a card's host when played: into the staging area or a play area unattached (Traps),
// onto a player's threat dial, or guarded by an encounter card (Guarded). Attaching a card to a card an event names (a Trap to
// the enemy that enters the staging area, Thrór's Key to a location), and putting an attachment into play.
import type { Effect, Instruction, InstructionOf } from "../../../catalog/boundary.ts";

import { frameScope, refCard } from "../../interpret/amounts.ts";
import { entersBlank } from "./entering.ts";
import { attachmentHostIds, enforceRestricted, hostTakesControl } from "../../player/attach.ts";
import { effectCause } from "../../core/cause.ts";
import { askTarget } from "../../windows/choices.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { playerCardEffectCanChoose, uniqueBlocked } from "../../core/keywords.ts";
import { effectsOf } from "../../windows/listen.ts";
import { matchesPick } from "../../interpret/pick.ts";
import { lastPicked, seatOf } from "../../interpret/player-verbs.ts";
import { printedOf } from "../../core/printed.ts";
import { queueEvent } from "../../windows/queue.ts";
import { attachBlocked } from "../../interpret/restrictions.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { inPlay, livingSeats, updateCard } from "../../core/state.ts";
import { patchTop } from "../../windows/windows.ts";
import { attachTo, moveCard } from "../../core/zones.ts";
import { areaHeadOf, stagingDest } from "../breaking/areas.ts";
import { discardUntilType } from "../encounter/discard-until.ts";
import { effectData, moveEncounter } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

type PlayInto = Extract<Instruction, { verb: "PlayInto" }>;
type PutIntoPlay = Extract<Instruction, { verb: "PutIntoPlay" }>;
type GuardType = Extract<Instruction, { verb: "Guarded" }>["types"][number];

// The pseudo host a card played into the staging area names.
export const STAGING_HOST = "staging";

function constantOf<V extends Instruction["verb"]>(ctx: ReduceContext, code: string, verb: V): { effect: Effect; instruction: InstructionOf<V> } | undefined {
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) if (instruction.verb === verb) return { effect, instruction: instruction as InstructionOf<V> };
  }
  return undefined;
}

// "Play ~ into the staging area unattached", "Play into your play area unattached", "Attach to a player's threat dial".
export function playIntoRule(ctx: ReduceContext, code: string): PlayInto | undefined {
  return constantOf(ctx, code, "PlayInto")?.instruction;
}

// The Guarded (X) keyword of a card, and the record that prints it.
export function guardedRule(ctx: ReduceContext, code: string): { effect: Effect; types: readonly GuardType[] } | undefined {
  const found = constantOf(ctx, code, "Guarded");
  return found ? { effect: found.effect, types: found.instruction.types } : undefined;
}

// Some card in play with this code is controlled by the seat ("Limit 1 per player" on a threat dial counts the copies the seat controls).
export function controlsCopy(state: ScenarioState, seat: number, code: string): boolean {
  return Object.values(state.cards).some((card) => card.code === code && inPlay(card.zone) && card.controller === seat);
}

// Some card in play with this code is controlled or owned by the seat ("Limit 1 per player" in a play area and on an attachment's host).
export function holdsCopy(state: ScenarioState, seat: number, code: string): boolean {
  return Object.values(state.cards).some((card) => card.code === code && inPlay(card.zone) && (card.controller === seat || card.owner === seat));
}

// Where a card that does not go on a card's host may be played: "staging", or "seat:N" for a play area or a threat dial.
// Null for an ordinary attachment.
export function playTargets(state: ScenarioState, seat: number, code: string, ctx: ReduceContext): string[] | null {
  // A blank card has lost where it says to go (entering.ts).
  if (entersBlank(state, code, ctx)) return [];
  const into = playIntoRule(ctx, code);
  if (into?.into === "staging") return [STAGING_HOST];
  if (into?.into === "playArea") return into.limitPerPlayer && holdsCopy(state, seat, code) ? [] : [`seat:${seat}`];
  if (into?.into === "threatDial") return livingSeats(state).filter((index) => !into.limitPerPlayer || !controlsCopy(state, index, code)).map((index) => `seat:${index}`);
  return guardedRule(ctx, code) ? [STAGING_HOST] : null;
}

/**
 * The places an attachment card may be played or put: where its PlayInto rule puts it (the staging area, a play area, a threat dial) or
 * the staging area of a Guarded card, else the cards it may be attached to for the seat (`attachmentHostIds`, with its options).
 * `guarded: false` leaves the Guarded card's staging area out (a card put into play is guarded first, putAttachmentIntoPlay).
 */
export function playPlaces(state: ScenarioState, seat: number, code: string, ctx: ReduceContext, options: { byEffect?: boolean; anySeat?: boolean; guarded?: false; cardId?: string; deckPlay?: boolean; moving?: boolean } = {}): string[] {
  const pseudo = options.guarded === false && !playIntoRule(ctx, code) ? null : playTargets(state, seat, code, ctx);
  return pseudo ?? attachmentHostIds(state, seat, code, ctx, { ...(options.byEffect != null ? { byEffect: options.byEffect } : {}), ...(options.anySeat != null ? { anySeat: options.anySeat } : {}), ...(options.cardId != null ? { cardId: options.cardId } : {}), ...(options.deckPlay != null ? { deckPlay: options.deckPlay } : {}), ...(options.moving != null ? { moving: options.moving } : {}) });
}

// Moves an attachment where a pseudo host puts it: the staging area, unattached, or a seat's play area (that seat controls it).
function placeUnattached(state: ScenarioState, id: string, hostId: string, seat: number): ScenarioState {
  if (hostId === STAGING_HOST) return updateCard(moveCard(state, id, stagingDest(state, seat)), id, { controller: seat, face: "up", exhausted: false });
  const target = seatOf(hostId) ?? seat;
  const moved = updateCard(moveCard(state, id, { zone: "play", seat: target }), id, { exhausted: false });
  return target === seat ? moved : updateCard(moved, id, { owner: seat });
}

// The card waits out of play, under its player's control, while the encounter deck is searched for its guard.
export function startGuard(state: ScenarioState, id: string, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  const card = state.cards[id];
  const rule = card ? guardedRule(ctx, card.code) : undefined;
  if (!card || !rule) return null;
  const owner = card.owner ?? card.controller ?? seat;
  const aside = updateCard(moveCard(state, id, { zone: "setAside" }), id, { controller: owner, host: null, face: "up", exhausted: false });
  return pushEffectFrame(
    { ...aside, window: null },
    {
      frame: "ResolveEffect",
      sourceId: id,
      actor: owner,
      peril: false,
      effectId: rule.effect.id,
      instructions: [{ verb: "GuardWith", card: id, types: [...rule.types] }],
      cancel: null,
      blockCancel: null,
      cause: effectCause(rule.effect),
      ...(state.window ? { resume: { window: state.window, seat: state.activeSeat } } : {}),
    },
    steps,
  );
}

// A card played onto a pseudo host (planning.ts playCard): a Guarded card starts its search for a guard, any other goes into
// the staging area or a play area. Null when the host is a card.
export function playElsewhere(state: ScenarioState, id: string, hostId: string | undefined, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (!hostId || state.cards[hostId]) return null;
  const card = state.cards[id];
  if (!card) return null;
  if (guardedRule(ctx, card.code)) {
    const played = queueEvent(state, { trigger: "played", seat, cardId: id });
    return startGuard(played, id, seat, ctx, steps);
  }
  const placed = placeUnattached(state, id, hostId, seat);
  return queueEvent(queueEvent(placed, { trigger: "played", seat, cardId: id }), { trigger: "enteredPlay", seat, cardId: id });
}

// The card is guarded by the encounter card: it stays out of play and is shown attached to it.
function guardBy(state: ScenarioState, id: string, guardId: string): ScenarioState {
  return attachTo(state, id, guardId);
}

// Puts an instruction at the front of the running effect's queue.
function next(state: ScenarioState, instruction: Instruction, seat: number): ScenarioState {
  const data = effectData(state);
  return data ? patchTop(state, { data: { ...data, queue: [{ instruction, seat, chosen: null }, ...data.queue] } }) : state;
}

// GuardWith (wor.guarded-x): cards come off the top of the encounter deck into its discard pile until one of a named type is
// discarded, and that card is added to the staging area and guards the attachment. With the deck empty the encounter discard pile is
// shuffled into it and the search goes on. With no card of a named type in the deck or the discard pile, the attachment enters play
// at once.
export function guardWith(state: ScenarioState, instruction: Extract<Instruction, { verb: "GuardWith" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[instruction.card];
  if (!card || card.zone !== "setAside" || card.host) return state;
  const { state: searched, found } = discardUntilType(state, instruction.types, ctx);
  if (found == null) return next(state, { verb: "PutIntoPlay", card: "self", unguarded: true }, focus.seat);
  return guardBy(moveEncounter(searched, found, "staging", focus.seat, ctx, steps), card.id, found);
}

// Puts a card into play on a pseudo host (a threat dial, a play area, the staging area), attached to no card, and announces it.
export function putUnattached(state: ScenarioState, id: string, hostId: string, seat: number): ScenarioState {
  return queueEvent(placeUnattached(state, id, hostId, seat), { trigger: "enteredPlay", seat, cardId: id });
}

// Attaches a card in its owner's play area to a card, or places it on a pseudo host, and announces it.
export function putOn(state: ScenarioState, id: string, hostId: string, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!state.cards[hostId]) return putUnattached(state, id, hostId, seat);
  const placed = updateCard(moveCard(state, id, { zone: "play", seat }), id, { exhausted: false, host: null });
  const attached = hostTakesControl(attachTo(placed, id, hostId), id, ctx);
  const announced = queueEvent(queueEvent(attached, { trigger: "enteredPlay", seat, cardId: id }), { trigger: "attached", seat, subject: id, other: hostId });
  return enforceRestricted(announced, hostId, ctx, steps);
}

// The hosts an attachment put into play may go on: where its PlayInto rule puts it, else the cards it may be attached to for the
// seat, that match the instruction's `host` filter (its `control` read from the actor's side; a filter that names no seat (`any`, `other`), or no filter, lets a card with no "Attach to" record go on a character of any seat).
function hostsFor(state: ScenarioState, instruction: PutIntoPlay, card: CardInstance, seat: number, focus: Focus, ctx: ReduceContext): string[] {
  const filter = instruction.host;
  // A card that was guarded entered play then (wor.guarded-x): attaching it now is a move, which a blank text box does not stop (ruling 2.35).
  const base = playPlaces(state, seat, card.code, ctx, { anySeat: filter?.control !== "you", guarded: false, ...(instruction.unguarded ? { moving: true } : {}) });
  return base.filter((hostId) => {
    if (hostId === card.id) return false;
    if (!filter) return true;
    const host = state.cards[hostId];
    if (!host) return false;
    if (filter.control === "you" && host.controller !== focus.seat) return false;
    if (filter.control === "other" && (host.controller == null || host.controller === focus.seat)) return false;
    return matchesPick(state, hostId, filter, { seat: focus.seat, sourceId: focus.sourceId, counting: true }, ctx);
  });
}

// PutIntoPlay of an attachment (the play family's verb, families/play/enter.ts, the only way an effect puts one into play): it
// enters play on a host the actor chooses, under the actor's, its owner's or the picked player's control, and is announced as
// entered and attached. A card with Guarded (X) that comes from out of play is guarded first: an encounter card of the named type is
// found and the attachment cannot be attached until it is free of encounters, when its owner gains control of it and attaches it
// (wor.guarded-x). `unguarded` is that last step (the guard left play): the owner puts it into play; with nowhere to go it goes to
// the owner's discard pile. With nowhere to go otherwise it stays where it is.
export function putAttachmentIntoPlay(state: ScenarioState, instruction: PutIntoPlay, id: string, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[id];
  if (!card || inPlay(card.zone)) return state;
  const printed = printedOf(ctx.cards, card.code);
  if (printed.type !== "attachment" || uniqueBlocked(state, printed, ctx.cards)) return state;
  const owner = card.owner ?? card.controller ?? focus.seat;
  // One that would enter play blank has no "Attach to" line: it stays where it is, with no search for a guard (ruling 3.021).
  if (!instruction.unguarded && entersBlank(state, card.code, ctx)) return state;
  if (!instruction.unguarded && guardedRule(ctx, card.code)) return startGuard(state, id, owner, ctx, steps) ?? state;
  const seat = instruction.unguarded || instruction.who === "owner" ? owner : instruction.who === "picked" ? seatOf(lastPicked(state)) : focus.seat;
  if (seat == null || !state.seats[seat] || state.seats[seat]?.eliminated) return state;
  const hosts = hostsFor(state, instruction, card, seat, focus, ctx);
  if (hosts.length === 0) return instruction.unguarded ? updateCard(moveCard(state, id, { zone: "discard", seat: owner }), id, { host: null }) : state;
  const host = focus.chosen && hosts.includes(focus.chosen) ? focus.chosen : hosts.length === 1 ? hosts[0] : undefined;
  if (!host) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null }, hosts) : putOn(state, id, hosts[0] ?? "", seat, ctx, steps);
  const placed = putOn(state, id, host, seat, ctx, steps);
  // A card that came from another player's deck stays that player's card (rr.ownership-and-control).
  return owner !== seat && placed.cards[id]?.owner == null ? updateCard(placed, id, { owner }) : placed;
}

// AttachSourceTo: the source attachment (or the last picked one) goes onto the card the reference names, if that card is in play and may have it.
export function attachSourceTo(state: ScenarioState, instruction: Extract<Instruction, { verb: "AttachSourceTo" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const sourceId = instruction.attachment === "picked" ? refCard(state, "picked", scope) : focus.sourceId;
  const source = sourceId ? state.cards[sourceId] : undefined;
  if (instruction.attachment === "picked" && (source == null || printedOf(ctx.cards, source.code).type !== "attachment")) return state;
  const targetId = refCard(state, instruction.card, scope);
  const target = targetId ? state.cards[targetId] : undefined;
  if (!source || !target || target.id === source.id || target.id === source.host || !inPlay(source.zone) || !inPlay(target.zone)) return state;
  // A Trap waiting in a staging area takes only an enemy that enters that area once stages are separate (mec109.multiple-staging-areas).
  if (source.zone === "staging" && areaHeadOf(state, source.id) !== areaHeadOf(state, target.id)) return state;
  const seat = source.controller ?? focus.seat;
  if (!playerCardEffectCanChoose(printedOf(ctx.cards, target.code), state, target.id, null, source.id) || attachBlocked(state, ctx, target.id, source.code, seat)) return state;
  const old = source.host ? state.cards[source.host] : undefined;
  let moved = old ? updateCard(state, old.id, { attachments: old.attachments.filter((other) => other !== source.id) }) : state;
  moved = updateCard(moved, source.id, { host: null });
  if (source.zone !== "play") moved = moveCard(moved, source.id, { zone: "play", seat });
  return queueEvent(attachTo(moved, source.id, target.id), { trigger: "attached", seat, subject: source.id, other: target.id });
}
